import { EventEmitter } from 'events';
declare class LocalChatBus extends EventEmitter {
    publish(topic: string, message: any): void;
}
export declare const localChatBus: LocalChatBus;
export declare function initKafka(): Promise<void>;
export declare function publishChatEvent(eventType: string, payload: any): Promise<void>;
export declare function disconnectKafka(): Promise<void>;
export {};
//# sourceMappingURL=kafka.d.ts.map