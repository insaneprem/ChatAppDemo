export declare const config: {
    port: number;
    jwtAccessSecret: string;
    services: {
        auth: string;
        user: string;
        message: string;
        presence: string;
    };
    kafka: {
        brokers: string[];
        topics: {
            message: string;
            presence: string;
        };
        groupId: string;
    };
};
//# sourceMappingURL=config.d.ts.map