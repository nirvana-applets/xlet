/** Every surface of the page module, in the order the tap hands a response to them. */
import { act } from "./act.ts";
import { activity } from "./activity.ts";
import { failures } from "./errors.ts";
import { explore } from "./explore.ts";
import { home } from "./home.ts";
import { mutations } from "./mutations.ts";
import { notifications } from "./notifications.ts";
import { profile } from "./profile.ts";
import type { Surface } from "./registry.ts";
import { saved } from "./saved.ts";
import { search } from "./search.ts";
import { session } from "./session.ts";
import { thread } from "./thread.ts";

export const SURFACES: readonly Surface[] = [failures, session, home, thread, profile, search, explore, notifications, saved, mutations, act, activity];
