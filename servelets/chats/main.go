package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/nirvanacp/hacklet/go/servelet"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
)

const schemaV1 = `
CREATE TABLE chats(owner TEXT,id TEXT,title TEXT NOT NULL,post TEXT NOT NULL,snapshot TEXT NOT NULL,pinned INTEGER NOT NULL DEFAULT 0,updated INTEGER NOT NULL,revision INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(owner,id)) STRICT;
CREATE INDEX recent ON chats(owner,pinned,updated,id);
CREATE INDEX posts ON chats(owner,post,id);
CREATE TABLE messages(owner TEXT,id TEXT,chat TEXT NOT NULL,role TEXT NOT NULL,text TEXT NOT NULL,model TEXT NOT NULL,tokens INTEGER NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(owner,id),FOREIGN KEY(owner,chat) REFERENCES chats(owner,id) ON DELETE CASCADE) STRICT;
CREATE INDEX history ON messages(owner,chat,created,id);
CREATE TABLE jobs(owner TEXT,id TEXT,chat TEXT NOT NULL,provider TEXT NOT NULL,model TEXT NOT NULL,question TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'queued',partial TEXT NOT NULL DEFAULT '',attempts INTEGER NOT NULL DEFAULT 0,revision INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL,PRIMARY KEY(owner,id),FOREIGN KEY(owner,chat) REFERENCES chats(owner,id) ON DELETE CASCADE) STRICT;
CREATE INDEX pending ON jobs(owner,created,id);
CREATE INDEX by_chat ON jobs(owner,chat);
`

func init() {
	if _, err := servelet.DB().Exec("PRAGMA foreign_keys=ON"); err != nil {
		panic(err)
	}
	if err := servelet.Migrate(schemaV1); err != nil {
		panic(err)
	}
	servelet.OnErase(func(caller string) error {
		_, err := servelet.DB().Exec("DELETE FROM chats WHERE instr(owner,?)=1", caller+":")
		return err
	})
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) { servelet.JSON(w, 200, M{"ready": true}) })
	for _, route := range []string{"GET /chats", "POST /chats", "GET /chats/{id}", "PUT /chats/{id}", "DELETE /chats/{id}", "POST /chats/{id}/messages", "GET /chats/{id}/messages", "POST /jobs", "PUT /jobs/{id}", "GET /jobs", "DELETE /jobs", "DELETE /{$}"} {
		method, path, _ := strings.Cut(route, " ")
		mux.HandleFunc(method+" /v1/{account}"+path, handle)
	}
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { servelet.Fail(w, 404, "not-found", "Unknown route") })
	servelet.Serve(mux)
}
func main() {}

type M = map[string]any

var valid = regexp.MustCompile("^[a-zA-Z0-9_-]{1,64}$").MatchString
var invalid = errors.New("invalid")
var large = errors.New("too-large")
var quota = errors.New("quota")
var conflict = errors.New("conflict")

func decode(r *http.Request, v any) bool {
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	return d.Decode(v) == nil && d.Decode(v) == io.EOF
}
func handle(w http.ResponseWriter, r *http.Request) {
	account, id := r.PathValue("account"), r.PathValue("id")
	if !valid(account) || id != "" && !valid(id) {
		servelet.Fail(w, 400, "invalid", "Invalid identifier")
		return
	}
	tx, err := servelet.DB().Begin()
	if err == nil {
		defer tx.Rollback()
		var status int
		var body any
		status, body, err = run(tx, servelet.Caller(r)+":"+account, id, r, time.Now().UnixMilli())
		if err == nil {
			err = tx.Commit()
		}
		if err == nil {
			if status == 204 {
				w.WriteHeader(status)
			} else {
				servelet.JSON(w, status, body)
			}
			return
		}
	}
	switch {
	case errors.Is(err, sql.ErrNoRows):
		servelet.Fail(w, 404, "not-found", "Record no longer exists")
	case errors.Is(err, servelet.ErrConstraint) || err == conflict:
		servelet.Fail(w, 409, "conflict", "Refresh before editing")
	case err == quota:
		servelet.Fail(w, 409, "quota", "Delete a chat to make space")
	case err == invalid || err == large:
		servelet.Fail(w, 400, err.Error(), "Check the fields and their size")
	default:
		servelet.Logf("Chat database operation failed")
		servelet.Fail(w, 500, "unavailable", "Chat storage unavailable")
	}
}
