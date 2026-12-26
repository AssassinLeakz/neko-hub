import { z } from "zod";

export const CanonicalId = z.string().regex(/^[a-z]+_[a-z0-9]{8,32}$/);
export const RequestMeta = z.object({ requestId:z.string().uuid(), correlationId:z.string().uuid(), timestamp:z.string().datetime(), schemaVersion:z.literal("1.0.0"), service:z.string() });
export const ErrorCode = z.enum(["UNAUTHENTICATED","FORBIDDEN","NOT_FOUND","VALIDATION_FAILED","CONFLICT","RATE_LIMITED","SERVICE_UNAVAILABLE","INTERNAL_ERROR"]);
export const ApiError = z.object({ success:z.literal(false), error:z.object({ code:ErrorCode, message:z.string(), details:z.record(z.string(),z.unknown()).optional() }), meta:RequestMeta });
export const envelope = <T extends z.ZodTypeAny>(data:T)=>z.object({success:z.literal(true),data,meta:RequestMeta});
export const collectionEnvelope = <T extends z.ZodTypeAny>(data:T)=>z.object({success:z.literal(true),data:z.array(data),meta:RequestMeta.extend({page:z.number().int().positive(),pageSize:z.number().int().min(1).max(480),total:z.number().int().nonnegative()})});
export type ApiErrorResponse=z.infer<typeof ApiError>;