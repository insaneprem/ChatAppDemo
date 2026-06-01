import { EventEmitter } from 'events';
declare class LocalPresenceBus extends EventEmitter {
    publish(topic: string, message: any): void;
}
export declare const localPresenceBus: LocalPresenceBus;
export declare function initKafka(): Promise<void>;
export declare function publishPresenceEvent(eventType: string, payload: any): Promise<void>;
export declare function disconnectKafka(): Promise<void>;
export {};
//# sourceMappingURL=kafka.d.ts.map