import { z } from "zod";import {CanonicalId,envelope} from "./common";
export const Role=z.enum(["user","creator","moderator","admin"]);export const Permission=z.enum(["profile:read","profile:write","collection:read","collection:write","search:read","admin:read"]);
export const User=z.object({id:CanonicalId,email:z.string().email(),displayName:z.string().min(2).max(48),role:Role,createdAt:z.string().datetime()});
export const Session=z.object({id:CanonicalId,user:User,permissions:z.array(Permission),expiresAt:z.string().datetime()});
export const SessionResponse=envelope(Session);export type SessionModel=z.infer<typeof Session>;