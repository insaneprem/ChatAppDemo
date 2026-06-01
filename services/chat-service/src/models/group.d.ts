export interface IGroup {
    _id: string;
    name: string;
    description?: string;
    avatarUrl?: string;
    creatorId: string;
    adminIds: string[];
    memberIds: string[];
    createdAt: Date;
    updatedAt: Date;
}
export declare const GroupModel: import("mongoose").Model<IGroup, {}, {}, {}, import("mongoose").Document<unknown, {}, IGroup, {}, {}> & IGroup & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=group.d.ts.map