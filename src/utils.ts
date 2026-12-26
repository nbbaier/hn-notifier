import { betterFetch } from "@better-fetch/fetch";
import type { Context } from "hono";

import type { HNItem, FollowedItem, NotificationResponse } from "./types";

interface FollowingEnv {
  Bindings: {
    following: {
      get: (key: string) => Promise<string | null>;
      put: (key: string, value: string) => Promise<void>;
    };
  };
}

export const HN_PREFIX = "hn_";
export const HN_BASE_URL = "https://news.ycombinator.com/item";

/**
 * Creates a URL for a Hacker News item
 * @param id - The ID of the Hacker News item
 * @returns The complete URL for the item
 */
export const createHNItemUrl = (id: number): string =>
  `${HN_BASE_URL}?id=${id}`;

/**
 * Standardizes error handling across the application
 * @param error - The error to handle
 * @returns An object containing the error message
 */
export const handleError = (error: unknown): { message: string } => {
  // Log the original error for debugging purposes
  console.error("Original error:", error);

  if (error instanceof Error) {
    return { message: error.message };
  }
  if (typeof error === "string") {
    return { message: error };
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return { message: error.message };
  }

  return { message: "An unexpected error occurred." };
};

/**
 * Calculates the number of comments for an HN item.
 * Uses descendants if available (for stories/polls), otherwise falls back to kids.length (for comments).
 * @param item - The HN item
 * @returns The number of comments
 */
export const getCommentCount = (item: HNItem): number =>
  item.descendants ?? item.kids?.length ?? 0;

/**
 * Validates and fetches a Hacker News item by ID
 * @param id - The ID of the item to fetch
 * @returns The fetched HN item
 * @throws {Error} if the item is invalid or cannot be fetched
 */
export const validateAndFetchHNItem = async (id: number) => {
  const { data, error } = await betterFetch<HNItem>(
    `https://hacker-news.firebaseio.com/v0/item/${id}.json`
  );

  if (error) {
    throw new Error(`Error getting HN item ${id}`);
  }

  if (data === null && error === null) {
    throw new Error(`HN item ${id} is not a valid item`);
  }

  return data;
};

/**
 * Updates the comment count for a followed item in the KV store
 * @param c - The Hono context
 * @param key - The key of the item in the KV store
 * @param currentComments - The current number of comments
 */
export const updateCommentCount = async <T extends FollowingEnv>(
  c: Pick<Context<T>, "env">,
  key: string,
  currentComments: number
) => {
  await c.env.following.put(key, currentComments.toString());
};

/**
 * Creates a notification response object
 * @param id - The ID of the HN item
 * @param storedComments - The number of comments stored in the KV store
 * @param currentComments - The current number of comments on HN
 * @param type - The type of the item (story, comment, or poll)
 * @param title - Optional title for story/poll items
 * @returns A notification response object
 */
export const createNotificationResponse = (
  id: number,
  storedComments: number,
  currentComments: number,
  type: "story" | "comment" | "poll",
  title?: string
): NotificationResponse => ({
  id,
  newComments: currentComments - storedComments,
  url: createHNItemUrl(id),
  notification: storedComments < currentComments,
  type,
  ...((type === "story" || type === "poll") && title ? { title } : {}),
});

/**
 * Determines and formats a notification for a HN item
 * @param c - The Hono context
 * @param data - The HN item data
 * @param item - The followed item from the KV store
 * @returns A notification response if there are new comments
 * @throws {Error} if the item type is invalid
 */
export const determineFormatNotification = async <T extends FollowingEnv>(
  c: Pick<Context<T>, "env">,
  data: HNItem,
  item: FollowedItem
) => {
  if (
    data.type !== "story" &&
    data.type !== "comment" &&
    data.type !== "poll"
  ) {
    throw new Error("Can't format this type of item");
  }

  const { key, id } = item;
  const storedComments = item?.comments ?? 0;
  const currentComments = getCommentCount(data);

  if (storedComments !== currentComments) {
    await updateCommentCount(c, key, currentComments);
  }

  return createNotificationResponse(
    id,
    storedComments,
    currentComments,
    data.type,
    data.title
  );
};

/**
 * Retrieves a followed item from the KV store
 * @param c - The Hono context
 * @param key - The key of the item in the KV store
 * @returns The followed item or null if not found
 */
export const getItem = async <T extends FollowingEnv>(
  c: Pick<Context<T>, "env">,
  key: string
): Promise<FollowedItem | null> => {
  const item = await c.env.following.get(key);

  if (!item) {
    return null;
  }

  const id = Number(key.split("_")[1]);

  return {
    key,
    id,
    comments: Number(item),
    url: createHNItemUrl(id),
  };
};
