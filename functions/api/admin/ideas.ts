import { adminChange, adminList, handle, type Context } from "../../../server/ideas";
export const onRequestGet = (c: Context): Promise<Response> => handle(() => adminList(c));
export const onRequestPost = (c: Context): Promise<Response> => handle(() => adminChange(c));
