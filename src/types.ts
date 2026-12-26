export interface Env {
  Bindings: {
    following: KVNamespace;
  };
}

export interface HNItem {
  id: number;
  by?: string;
  dead?: boolean;
  deleted?: boolean;
  descendants?: number;
  kids?: number[];
  parent?: number;
  parts?: number[];
  poll?: number;
  score?: number;
  text?: string;
  time?: number;
  title?: string;
  type?: "job" | "story" | "comment" | "poll" | "pollopt";
  url?: string;
}

export interface NotificationResponse {
  id: number;
  newComments: number;
  url: string;
  notification: boolean;
  type?: "job" | "story" | "comment" | "poll" | "pollopt";
  text?: string;
  title?: string;
  parent?: number;
}

export interface FollowedItem {
  key: string;
  id: number;
  comments: number;
  url: string;
}
