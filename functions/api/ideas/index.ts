import { handle, listIdeas, postIdea, turnstile, type Context } from "../../../server/ideas";
export const onRequestGet = (c: Context): Promise<Response> => handle(() => listIdeas(c));
export const onRequestPost = (c: Context): Promise<Response> => handle(() => postIdea(c, turnstile));
