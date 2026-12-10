/**
 * The records the page module publishes and the data layer reads. Every string comes from X's own
 * responses and is website text: plain data, never markup or instructions. No UI framework here.
 */

/** A run of post text; a link, mention or hashtag carries an absolute https href. */
export interface TextPart {
  text: string;
  href?: string;
}

/** An account as a post, notification or list names it. */
export interface User {
  id: string;
  handle: string;
  name: string;
  /** X's https avatar URL (pbs.twimg.com), or null. */
  avatar: string | null;
  verified: boolean;
  protected: boolean;
}

/** An account in a list of people, such as search People. */
export interface Person extends User {
  bio: TextPart[];
}

/** A profile's header. Whether it is the viewer's own is computed in the data layer from `session`. */
export interface Profile extends Person {
  banner: string | null;
  followers: number;
  following: number;
  posts: number;
  location: string;
  url: string | null;
  /** Epoch milliseconds, or null. */
  joinedAt: number | null;
  /** Whether the signed-in account follows this one, as X's profile response says; null when it does not say. */
  follows?: boolean | null;
}

/** One MP4 file of a video; `bitrate` in bits per second, 0 when X does not say. */
export interface VideoFile {
  url: string;
  bitrate: number;
}

export interface Media {
  type: "photo" | "video" | "gif";
  /** The photo, or the video's poster image. */
  url: string;
  w: number;
  h: number;
  alt?: string;
  /**
   * Videos and GIFs. `mp4` is a GIF's file. `files` are the MP4 files X's response names, highest
   * bitrate first; empty for a video X streams only, such as a live broadcast, which plays in X's
   * own player. Copies kept from before `files` existed lack it.
   */
  video?: { mp4: string | null; files?: VideoFile[]; durationMs: number | null; aspect: number };
}

export interface Counts {
  reply: number;
  repost: number;
  like: number;
  quote: number;
  bookmark: number;
  /** null when X shows no view count. */
  views: number | null;
}

export interface Post {
  id: string;
  author: User;
  parts: TextPart[];
  /** The text was cut to fit a record; the post screen shows the full text when X sent it. */
  cut?: boolean;
  /** At most 4. */
  media: Media[];
  counts: Counts;
  liked: boolean;
  reposted: boolean;
  bookmarked: boolean;
  /** Epoch milliseconds. */
  at: number;
  /** One level deep: a quoted post carries no quote of its own. */
  quoted?: Post | null;
  replyTo?: { handle: string };
  /** X withholds the post (deleted, protected, suspended): its text says why. */
  tombstone?: string;
}

/** One row of a list feed. */
export interface Row {
  /** For a repost, the original post. */
  post: Post;
  repostBy?: { name: string; handle: string };
  /** Joined to the next row as one conversation. */
  linked?: boolean;
  /** The pinned post of a profile. */
  pinned?: boolean;
}

export type NotificationKind = "like" | "repost" | "follow" | "reply" | "mention" | "quote" | "other";

/** A notification without a post body, such as "Ana and 3 others liked your post". */
export interface Notification {
  id: string;
  kind: NotificationKind;
  /** X's icon name for the notification. */
  icon: string;
  text: TextPart[];
  at: number;
  /** At most 5. */
  users: User[];
  post?: Post | null;
  url: string | null;
}

/** One record of the `notifications` feed: key `n:<id>` for a notice, `p:<post id>` for a post. */
export type NotificationItem = { kind: "notice"; notice: Notification } | { kind: "post"; row: Row };

export interface Trend {
  name: string;
  /** What a tap searches for. */
  query: string;
  context: string;
  meta: string;
  rank: number | null;
}

export interface Session {
  /** null until known. */
  signedIn: boolean | null;
  viewer: { handle: string; name: string | null; avatar: string | null; id: string | null } | null;
}

/** One direct message X's page received, as the `activity` value carries it (decision-0097). */
export interface DirectMessage {
  /** X's event id, a numeric string that grows with time. */
  id: string;
  /** Epoch milliseconds, or 0 when X left it out. */
  at: number;
  /** X's numeric user id of the sender, or null when the answer left it out. */
  senderId: string | null;
  /** The sender's handle in lower case and display name, when X's response names them. */
  senderHandle: string | null;
  senderName: string | null;
  /** At most 200 characters. */
  text: string;
}

/**
 * What X's page already loaded about new activity (`activity`, a value, never persisted): the
 * unread counts X shows on its bell and its Messages icon, and the direct messages its inbox
 * updates carried. null fields are not known yet. Messages are read only while the applet asks
 * for them (`activityMessages`); otherwise `messages` stays empty.
 */
export interface Activity {
  ntab: number | null;
  dm: number | null;
  /** The newest last, at most 20. */
  messages: DirectMessage[];
  /** An inbox answer was read since messages were asked for: `messages` is X's unseen state, a baseline. */
  inbox: boolean;
  /** Whether the page reads messages now, as the applet asked in this document. */
  listening: boolean;
}

export type MutationAction = "like" | "repost" | "bookmark" | "post" | "delete";

/**
 * A tapped read X did not answer: a status other than 200, or a body that is not JSON. Filed for
 * the list it was for (`feed`, `key`) when the surface could tell, else with `feed: null`. A later
 * page merged into that list removes it.
 */
export interface LoadFailure {
  op: string;
  status: number;
  feed: string | null;
  key: string | null;
  at: number;
}

/** One tapped write response, as the `mutations` feed logs it. */
export interface Mutation {
  seq: number;
  postId: string | null;
  action: MutationAction;
  on: boolean;
  op: string;
  ok: boolean;
  at: number;
  error?: string;
}

export type HomeTab = "foryou" | "following";

export type SearchProduct = "Top" | "Latest" | "Media" | "People";
