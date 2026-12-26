import { handle, voteIdea, type Context } from "../../../../server/ideas";
export const onRequestPost = (c: Context): Promise<Response> => handle(() => voteIdea(c));
