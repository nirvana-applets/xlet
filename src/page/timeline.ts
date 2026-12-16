import type { Post, Media } from "../shared/post";
import { imageUrl,videoUrl,type Variant } from "../shared/post";
import { numeric } from "./identity";

// Only decode post objects in timeline placements, never arbitrary nested users or recommendations.
type Json = Record<string,any>;
const string = (v:unknown) => typeof v === "string" ? v : "";
export function normalize(input:Json, nested=false):Post|undefined {
  const result = input?.tweet ?? input;
  const legacy = result?.legacy;
  const original = result?.retweeted_status_result?.result ?? legacy?.retweeted_status_result?.result;
  const user = result?.core?.user_results?.result;
  const handle = user?.core?.screen_name ?? user?.legacy?.screen_name;
  const name = string(user?.core?.name ?? user?.legacy?.name);
  if (original && !nested) {
    const post = normalize(original,true);
    if (post) return {...post,repostedBy:name};
  }
  const id = numeric(result?.rest_id ?? legacy?.id_str);
  if (!id || !/^\w{1,15}$/.test(string(handle)) || !legacy) return;
  const avatar = imageUrl(user.avatar?.image_url ?? user.legacy?.profile_image_url_https);
  const long = result.note_tweet?.note_tweet_results?.result;
  let text = string(long?.text ?? result.details?.full_text ?? legacy.full_text);
  const linkLabels:Record<string,string>={};
  for (const entity of long?.entity_set?.urls ?? result.url_entities ?? legacy.entities?.urls ?? []) {
    if (entity.url && /^https?:\/\//.test(entity.expanded_url)) {
      text=text.replace(entity.url,()=>entity.expanded_url);
      if (typeof entity.display_url==="string") linkLabels[entity.expanded_url]=entity.display_url.slice(0,100);
    }
  }
  const media:Media[] = [];
  const sources=[result.media_entities2,legacy.extended_entities?.media,legacy.entities?.media,result.media_entities]
    .filter(Array.isArray).flatMap(items=>items.slice(0,4)).filter(Boolean);
  for (const item of sources) {
    const poster = imageUrl(item.media_url_https ?? item.media_info?.original_img_url ?? item.media_results?.result?.media_info?.original_img_url);
    if (!poster) continue;
    if (item.url) text=text.replace(item.url,"").trimEnd();
    else if (Array.isArray(item.indices) && item.indices[1]===text.length && /^https:\/\/t\.co\/\w+$/.test(text.slice(item.indices[0]))) text=text.slice(0,item.indices[0]).trimEnd();
    const dims=item.original_info??item.media_info??item.media_results?.result?.media_info??item.sizes?.large;
    const width=Number(dims?.width??dims?.original_img_width??dims?.w);
    const height=Number(dims?.height??dims?.original_img_height??dims?.h);
    const ratio=width>0&&height>0?Math.max(.75,Math.min(16/9,width/height)):undefined;
    const existing=media.find(m=>m.poster===poster);
    const nested=item.media_results?.result;
    const details=[item,item.media_info,nested,nested?.media_info,nested?.legacy].filter(Boolean);
    const infos=details.flatMap(value=>[value.video_info,value.videoInfo,value]).filter(Boolean);
    const info=infos.find(value=>Array.isArray(value.variants));
    const variants:Variant[]=existing?.variants??[];
    let hls=existing?.hls;
    for (const file of infos.flatMap(v=>Array.isArray(v.variants)?v.variants.slice(0,12):[])) {
      hls??=videoUrl(file?.url,true);
      const url=videoUrl(file?.url);
      if (!url || variants.some(v=>v.url===url) || variants.length>=12) continue;
      const size=url.match(/\/(\d+)x(\d+)\//);
      variants.push({url,bitrate:Number(file.bitrate??file.bit_rate??file.bitRate)||0,label:size?Math.min(+size[1],+size[2])+"p":"MP4"});
    }
    variants.sort((a,b)=>b.bitrate-a.bitrate);
    const seconds=Math.round(Number(info?.duration_millis??info?.durationMillis)/1000);
    const duration=seconds>0?Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"):undefined;
    const kind=details.some(v=>v.type==="animated_gif"||v.__typename==="ApiAnimatedGif")?"gif":
      item.type==="video"||info?"video":"image";
    if (existing) {
      existing.hls=hls;
      existing.duration??=duration;
      if(kind==="gif" || existing.kind==="image")existing.kind=kind;
    } else if (media.length<4) media.push({poster,ratio,variants,hls,duration,kind,alt:string(item.ext_alt_text).slice(0,1000)});
  }
  text=text.replaceAll("&gt;",">").replaceAll("&lt;","<").replaceAll("&amp;","&");
  const post:Post = {id,author:{name:name||handle,handle},text:text.slice(0,8000),
    truncated:text.length>8000 || (!long && !!legacy.truncated),
    counts:{},actions:{}};
  const parent=numeric(legacy.in_reply_to_status_id_str);
  if(parent)post.replyTo=parent;
  if (Object.keys(linkLabels).length) post.linkLabels=linkLabels;
  const edits=result.edit_control?.edit_tweet_ids??result.edit_control?.edit_control_initial?.edit_tweet_ids;
  if(Array.isArray(edits)&&edits.length>1&&edits.includes(id))post.edited=true;
  if (avatar) post.author.avatar=avatar;
  if (user.is_blue_verified===true || user.verification?.is_blue_verified===true) post.author.badge="blue";
  if (media.length) { post.media=media; post.sensitive=!!legacy.possibly_sensitive; }
  if (Number.isFinite(Date.parse(legacy.created_at))) post.created=Date.parse(legacy.created_at);
  if (Number(result.details?.created_at_ms)>0) post.created=Number(result.details.created_at_ms);
  const counts=result.counts ?? legacy, viewer=result.perspective ?? legacy;
  for (const [key,value] of Object.entries({reply:counts.reply_count,repost:counts.retweet_count,like:counts.favorite_count,bookmark:counts.bookmark_count??legacy.bookmark_count,views:Number(result.views?.count??counts.view_count??result.view_count_info?.count)}))
    if (Number.isSafeInteger(value)) Object.assign(post.counts!,{[key]:value});
  for (const [key,value] of Object.entries({like:viewer.favorited,repost:viewer.retweeted,bookmark:viewer.bookmarked}))
    if (typeof value==="boolean") Object.assign(post.actions!,{[key]:value?"on":"off"});
  const quote = !nested && normalize(result.quoted_tweet_results?.result ?? result.quoted_status_result?.result ?? legacy.quoted_status_result?.result ?? result.quoted_tweet_result?.result,true);
  if (quote) post.quote=quote;
  const note = string(result.birdwatch_pivot?.note?.text ?? result.birdwatch_pivot?.subtitle?.text);
  if (note) post.note=note.slice(0,2000);
  const values = result.card?.legacy?.binding_values;
  if (Array.isArray(values)) {
    const fields = new Map(values.map(v=>[v.key,v.value?.string_value]));
    const options = [1,2,3,4].map(i=>string(fields.get("choice"+i+"_label"))).filter(Boolean);
    const link=[fields.get("card_url"),result.card.legacy.url,fields.get("vanity_url")].map(value=>string(value))
      .find(value=>/^https?:\/\//i.test(value)&&URL.canParse(value)&&!new URL(value).username&&!new URL(value).password);
    const title=string(fields.get("title")).slice(0,180);
    if (title && link) {
      const url=new URL(link);
      const image=imageUrl(values.find(v=>["summary_photo_image_large","thumbnail_image_original"].includes(v.key))?.value?.image_value?.url);
      if (!url.username && !url.password) post.card={title,url:url.href,image};
    }
    if (options.length>1) post.poll=options.map(label=>({label}));
  }
  return post;
}

export function timeline(data:Json) {
  const instructions = data?.home?.home_timeline_urt?.instructions ??
    data?.threaded_conversation_with_injections_v2?.instructions ?? data?.tweet_result_by_rest_id?.result?.timeline?.instructions;
  const rows = new Map<string,Post>();
  let end=false;
  const aliases=new Map<string,string>();
  function add(item:Json, ad=false, pinned=false) {
    const post = normalize(item?.tweet_results?.result ?? item?.tweetResult?.result);
    if (!post) return;
    const target=item?.tweet_results?.result??item?.tweetResult?.result;
    const id=numeric((target?.tweet??target)?.rest_id);
    if (id && id!==post.id) aliases.set(id,post.id);
    if (pinned || rows.get(post.id)?.pinned) post.pinned=true;
    if (ad || item.promotedMetadata || rows.get(post.id)?.ad) post.ad=true;
    rows.set(post.id,post);
  }
  for (const instruction of instructions ?? []) {
    if (instruction.type==="TimelineTerminateTimeline" && instruction.direction==="Bottom") end=true;
    const pinned=instruction.type==="TimelinePinEntry";
    for (const entry of pinned && instruction.entry?[instruction.entry]:instruction.entries ?? instruction.moduleItems ?? []) {
      const content=entry.content ?? entry.item;
      if (!content) continue;
      const ad=!!content.promotedMetadata || /^promoted/.test(entry.entryId);
      add(content.itemContent,ad,pinned);
      for (const child of content.items ?? []) add(child.item?.itemContent,ad);
    }
  }
  const unavailable=["TweetUnavailable","TweetTombstone"].includes(data?.tweet_result_by_rest_id?.result?.__typename);
  const focal=normalize(data?.tweet_result_by_rest_id?.result ?? data?.tweetResult?.result);
  const focalId=numeric((data?.tweet_result_by_rest_id?.result??data?.tweetResult?.result)?.rest_id);
  if (focal && focalId && focalId!==focal.id) aliases.set(focalId,focal.id);
  if (focal && !rows.has(focal.id)) rows.set(focal.id,focal);
  return {aliases,rows:[...rows.values()],end:end || unavailable,append:false};
}
