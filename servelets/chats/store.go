package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
)

type message struct {
	ID, Role, Text, Model string
	Tokens                int
}

func appendMessage(tx *sql.Tx, o, c string, m message, now int64) (int, any, error) {
	if !valid(m.ID) || (m.Role != "user" && m.Role != "assistant") || m.Text == "" || len(m.Model) > 128 || m.Tokens < 0 {
		return 0, nil, invalid
	}
	if len(m.Text) > 131072 || size(m.Text) > 190000 {
		return 0, nil, large
	}
	var same int
	err := tx.QueryRow("SELECT chat=? AND role=? AND text=? AND model=? AND tokens=? FROM messages WHERE owner=? AND id=?", c, m.Role, m.Text, m.Model, m.Tokens, o, m.ID).Scan(&same)
	if err == nil {
		if same == 1 {
			return 200, M{"revision": 1}, nil
		}
		return 0, nil, conflict
	}
	if err != sql.ErrNoRows {
		return 0, nil, err
	}
	var count int
	if err = tx.QueryRow("SELECT count(*) FROM messages WHERE owner=?", o).Scan(&count); err != nil {
		return 0, nil, err
	}
	if count >= 20000 {
		return 0, nil, quota
	}
	if _, err = tx.Exec("INSERT INTO messages VALUES(?,?,?,?,?,?,?,?)", o, m.ID, c, m.Role, m.Text, m.Model, m.Tokens, now); err != nil {
		return 0, nil, err
	}
	_, err = tx.Exec("UPDATE chats SET updated=?,revision=revision+1 WHERE owner=? AND id=?", now, o, c)
	return 201, M{"revision": 1}, err
}
func size(v any) int { b, _ := json.Marshal(v); return len(b) }
func run(tx *sql.Tx, o, id string, r *http.Request, now int64) (int, any, error) {
	q := r.URL.Query()
	if r.Method == "DELETE" && strings.HasSuffix(r.Pattern, "/jobs") {
		filter := ""
		args := []any{o}
		if q.Has("provider") {
			if !valid(q.Get("provider")) {
				return 0, nil, invalid
			}
			filter = " AND provider=?"
			args = append(args, q.Get("provider"))
		}
		_, err := tx.Exec("UPDATE jobs SET state='cancelled',partial='',revision=revision+1 WHERE owner=? AND state IN ('queued','running','failed')"+filter, args...)
		return 204, nil, err
	}
	if r.Method == "DELETE" && id == "" {
		_, e := tx.Exec("DELETE FROM chats WHERE owner=?", o)
		return 204, nil, e
	}
	if r.Method == "GET" && (id == "" || strings.HasSuffix(r.Pattern, "/messages")) {
		return list(tx, o, id, r)
	}
	if strings.HasSuffix(r.Pattern, "/jobs") {
		return newJob(tx, o, r, now)
	}
	if strings.Contains(r.Pattern, "/jobs/") {
		return checkpoint(tx, o, id, r, now)
	}
	var in struct{ ID, Title, Post, Snapshot string }
	if id == "" {
		if !decode(r, &in) || !valid(in.ID) || strings.TrimSpace(in.Title) == "" || len(in.Title) > 512 || len(in.Post) > 32 {
			return 0, nil, invalid
		}
		if size(in.Snapshot) > 96000 {
			return 0, nil, large
		}
		id = in.ID
	}
	var title, post, snapshot string
	var pinned, rev int
	var updated int64
	err := tx.QueryRow("SELECT title,post,snapshot,pinned,revision,updated FROM chats WHERE owner=? AND id=?", o, id).Scan(&title, &post, &snapshot, &pinned, &rev, &updated)
	status := 200
	if in.ID != "" {
		if err == sql.ErrNoRows {
			var count int
			if e := tx.QueryRow("SELECT count(*) FROM chats WHERE owner=?", o).Scan(&count); e != nil {
				return 0, nil, e
			}
			if count >= 2000 {
				return 0, nil, quota
			}
			title, post, snapshot, rev, updated = in.Title, in.Post, in.Snapshot, 1, now
			_, err = tx.Exec("INSERT INTO chats(owner,id,title,post,snapshot,updated) VALUES(?,?,?,?,?,?)", o, id, title, post, snapshot, now)
			status = 201
		} else if err == nil && (title != in.Title || post != in.Post || snapshot != in.Snapshot) {
			return 0, nil, conflict
		}
	}
	if err != nil {
		return 0, nil, err
	}
	if r.Method == "DELETE" {
		v, e := strconv.Atoi(q.Get("revision"))
		if e != nil {
			return 0, nil, invalid
		}
		if rev != v {
			return 0, nil, conflict
		}
		_, e = tx.Exec("DELETE FROM chats WHERE owner=? AND id=? AND revision=?", o, id, rev)
		return 204, nil, e
	}
	if r.Method == "PUT" {
		var m struct {
			Title    string
			Pinned   bool
			Revision int
		}
		if !decode(r, &m) || strings.TrimSpace(m.Title) == "" || len(m.Title) > 512 {
			return 0, nil, invalid
		}
		if m.Revision != rev {
			return 0, nil, conflict
		}
		_, e := tx.Exec("UPDATE chats SET title=?,pinned=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?", m.Title, m.Pinned, o, id, rev)
		return 200, M{"revision": rev + 1}, e
	}
	if strings.HasSuffix(r.Pattern, "/messages") {
		var m message
		if !decode(r, &m) {
			return 0, nil, invalid
		}
		return appendMessage(tx, o, id, m, now)
	}
	return status, M{"id": id, "title": title, "post": post, "snapshot": snapshot, "updatedAtMs": updated, "pinned": pinned, "revision": rev}, nil
}
func newJob(tx *sql.Tx, o string, r *http.Request, now int64) (int, any, error) {
	var j struct{ ID, Chat, Provider, Model, Question string }
	if !decode(r, &j) || !valid(j.ID) || len(j.ID) > 62 || !valid(j.Chat) || !valid(j.Provider) || len(j.Model) > 128 || j.Model == "" || j.Question == "" || size(j.Question) > 20000 {
		return 0, nil, invalid
	}
	var same, rev int
	e := tx.QueryRow("SELECT chat=? AND provider=? AND model=? AND question=?,revision FROM jobs WHERE owner=? AND id=?", j.Chat, j.Provider, j.Model, j.Question, o, j.ID).Scan(&same, &rev)
	if e == nil {
		if same == 0 {
			return 0, nil, conflict
		}
		return 200, M{"revision": rev}, nil
	}
	if e != sql.ErrNoRows {
		return 0, nil, e
	}
	// Keep recent terminal receipts for idempotence without accumulating every job.
	if _, e = tx.Exec("DELETE FROM jobs WHERE owner=? AND state IN ('done','cancelled') AND id NOT IN (SELECT id FROM jobs WHERE owner=? AND state IN ('done','cancelled') ORDER BY created DESC,id DESC LIMIT 200)", o, o); e != nil {
		return 0, nil, e
	}
	var unfinished int
	if e = tx.QueryRow("SELECT count(*) FROM jobs WHERE owner=? AND state IN ('queued','running','failed')", o).Scan(&unfinished); e != nil {
		return 0, nil, e
	}
	if unfinished >= 100 {
		return 0, nil, quota
	}
	if e = tx.QueryRow("SELECT revision FROM chats WHERE owner=? AND id=?", o, j.Chat).Scan(&rev); e != nil {
		return 0, nil, e
	}
	if _, _, e = appendMessage(tx, o, j.Chat, message{j.ID, "user", j.Question, j.Model, 0}, now); e != nil {
		return 0, nil, e
	}
	_, e = tx.Exec("INSERT INTO jobs(owner,id,chat,provider,model,question,created) VALUES(?,?,?,?,?,?,?)", o, j.ID, j.Chat, j.Provider, j.Model, j.Question, now)
	return 201, M{"revision": 1}, e
}
func checkpoint(tx *sql.Tx, o, id string, r *http.Request, now int64) (int, any, error) {
	var j struct {
		Revision, Attempts, Tokens int
		State, Partial             string
	}
	if !decode(r, &j) || j.Attempts < 0 || j.Attempts > 2 || j.Tokens < 0 {
		return 0, nil, invalid
	}
	if len(j.Partial) > 131072 || size(j.Partial) > 190000 {
		return 0, nil, large
	}
	var chat, model, state string
	var rev, attempts int
	if e := tx.QueryRow("SELECT chat,model,state,revision,attempts FROM jobs WHERE owner=? AND id=?", o, id).Scan(&chat, &model, &state, &rev, &attempts); e != nil {
		return 0, nil, e
	}
	if state == "done" && j.State == "done" && j.Revision+1 == rev && attempts == j.Attempts {
		var same int
		if e := tx.QueryRow("SELECT text=? AND tokens=? FROM messages WHERE owner=? AND id=?", j.Partial, j.Tokens, o, "a_"+id).Scan(&same); e != nil {
			return 0, nil, e
		}
		if same == 1 {
			return 200, M{"revision": rev}, nil
		}
	}
	if j.Revision != rev || state == "done" || state == "cancelled" || j.Attempts < attempts || j.Attempts > attempts+1 {
		return 0, nil, conflict
	}
	switch j.State {
	case "done":
		if attempts == 0 {
			return 0, nil, invalid
		}
		if _, _, e := appendMessage(tx, o, chat, message{"a_" + id, "assistant", j.Partial, model, j.Tokens}, now); e != nil {
			return 0, nil, e
		}
		j.Partial = ""
	case "running", "failed":
		if j.Attempts == 0 {
			return 0, nil, invalid
		}
	case "cancelled":
		j.Partial = ""
	default:
		return 0, nil, invalid
	}
	_, e := tx.Exec("UPDATE jobs SET state=?,partial=?,attempts=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?", j.State, j.Partial, j.Attempts, o, id, rev)
	return 200, M{"revision": rev + 1}, e
}

func list(tx *sql.Tx, o, id string, r *http.Request) (int, any, error) {
	q := r.URL.Query()
	after := q.Get("after")
	if len(after) > 100 || len(q.Get("q")) > 256 {
		return 0, nil, invalid
	}
	limit := 50
	fields := "id,title,post,pinned,revision,updated AS updatedAtMs"
	table, order, where := "chats", "pinned,updated,id", ""
	args := []any{o}
	if id != "" {
		table, order, fields, limit = "messages", "created,id", "id,role,text,model,tokens,created AS createdAtMs", 100
		where = " AND chat=?"
		args = append(args, id)
	} else if strings.HasSuffix(r.Pattern, "/jobs") {
		table, order, fields = "jobs", "created,id", "id,chat,provider,model,question,state,partial,attempts,revision,created AS createdAtMs"
		where = " AND state IN ('queued','running','failed')"
	} else {
		if p := q.Get("post"); p != "" {
			where += " AND post=?"
			args = append(args, p)
		}
		if s := q.Get("q"); s != "" {
			where += " AND (instr(lower(title),lower(?)) OR EXISTS (SELECT 1 FROM messages m WHERE m.owner=chats.owner AND m.chat=chats.id AND instr(lower(m.text),lower(?))))"
			args = append(args, s, s)
		}
	}
	if after != "" {
		parts := strings.Split(after, ".")
		if len(parts) != 3 || !valid(parts[2]) {
			return 0, nil, invalid
		}
		stamp, err := strconv.ParseInt(parts[1], 10, 64)
		if err != nil || stamp < 0 {
			return 0, nil, invalid
		}
		if table == "chats" {
			if parts[0] != "0" && parts[0] != "1" {
				return 0, nil, invalid
			}
			where += " AND (pinned,updated,id) < (?,?,?)"
			args = append(args, int(parts[0][0]-'0'), stamp, parts[2])
		} else {
			if parts[0] != "c" {
				return 0, nil, invalid
			}
			where += " AND (created,id) < (?,?)"
			args = append(args, stamp, parts[2])
		}
	}
	sort := strings.ReplaceAll(order, ",", " DESC,") + " DESC"
	// Bound the SQL bridge before loading large bodies into Go.
	weight := "1"
	if table == "messages" {
		weight = "length(CAST(text AS blob))"
	} else if table == "jobs" {
		weight = "length(CAST(partial AS blob))+length(CAST(question AS blob))"
	}
	query := "WITH page AS (SELECT rowid AS k," + weight + " AS n FROM " + table + " WHERE owner=?" + where + " ORDER BY " + sort + " LIMIT ?) SELECT " + fields + " FROM " + table + " WHERE rowid IN (SELECT k FROM (SELECT k,sum(n) OVER (ORDER BY seq) AS total FROM (SELECT k,n,row_number() OVER () AS seq FROM page)) WHERE total<=420000) ORDER BY " + sort
	rows, e := tx.Query(query, append(args, limit+1)...)
	if e != nil {
		return 0, nil, e
	}
	defer rows.Close()
	cols, _ := rows.Columns()
	items := []M{}
	next := ""
	used := 0
	for rows.Next() {
		vals := make([]any, len(cols))
		ptr := make([]any, len(cols))
		for i := range vals {
			ptr[i] = &vals[i]
		}
		if e := rows.Scan(ptr...); e != nil {
			return 0, nil, e
		}
		m := M{}
		for i, k := range cols {
			m[k] = vals[i]
		}
		used += size(m) + 1
		if used > 245000 || len(items) == limit {
			if len(items) == 0 {
				return 0, nil, large
			}
			last := items[len(items)-1]
			if table == "chats" {
				next = fmt.Sprint(last["pinned"], ".", last["updatedAtMs"], ".", last["id"])
			} else {
				next = fmt.Sprint("c.", last["createdAtMs"], ".", last["id"])
			}
			break
		}
		items = append(items, m)
	}
	return 200, M{"items": items, "next": next}, rows.Err()
}
