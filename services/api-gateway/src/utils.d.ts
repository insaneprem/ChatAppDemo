import { Response } from 'express';
/**
 * Promisifies a standard gRPC client unary call.
 */
export declare function promisifyGrpc<TReq, TRes>(clientMethod: (req: TReq, callback: (err: any, res: TRes) => void) => void, request: TReq): Promise<TRes>;
/**
 * Maps gRPC errors to REST HTTP responses.
 */
export declare function handleHttpError(res: Response, error: any): Response<any, Record<string, any>>;
//# sourceMappingURL=utils.d.ts.map