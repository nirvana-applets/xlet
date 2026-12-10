// Small hand-written shapes of X's GraphQL answers. They keep only the fields the readers read;
// every id, handle, name and text is made up.

export const AVATAR = "https://pbs.twimg.com/profile_images/1/avatar_normal.jpg";

export const user = (id, handle, name = `Person ${id}`) => ({
  __typename: "User",
  rest_id: id,
  core: { screen_name: handle, name },
  avatar: { image_url: AVATAR },
  legacy: {},
});

export const tweet = (id, author, text = `Text of post ${id}`, legacy = {}) => ({
  __typename: "Tweet",
  rest_id: id,
  core: { user_results: { result: author } },
  views: { count: "40" },
  legacy: {
    full_text: text,
    created_at: "Wed Dec 09 10:00:00 +0000 2026",
    reply_count: 1, retweet_count: 2, favorite_count: 3, quote_count: 0, bookmark_count: 0,
    favorited: false, retweeted: false, bookmarked: false,
    entities: {},
    ...legacy,
  },
});

export const entry = (id, result) => ({
  entryId: `tweet-${id}`,
  content: { entryType: "TimelineTimelineItem", itemContent: { itemType: "TimelineTweet", tweet_results: { result } } },
});

export const cursor = (kind, value) => ({
  entryId: `cursor-${kind}-${value}`,
  content: { entryType: "TimelineTimelineCursor", cursorType: kind === "top" ? "Top" : "Bottom", value },
});

export const conversation = (id, results) => ({
  entryId: `conversationthread-${id}`,
  content: {
    entryType: "TimelineTimelineModule",
    items: results.map(result => ({ entryId: `conversationthread-${id}-tweet-${result.rest_id}`, item: { itemContent: { itemType: "TimelineTweet", tweet_results: { result } } } })),
  },
});

export const addEntries = entries => ({ type: "TimelineAddEntries", entries });
