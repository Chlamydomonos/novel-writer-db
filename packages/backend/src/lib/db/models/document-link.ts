import {
    CreationOptional,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    Model,
    NonAttribute,
} from '@sequelize/core';
import { Attribute, AutoIncrement, BelongsTo, NotNull, PrimaryKey } from '@sequelize/core/decorators-legacy';
import { Document } from './document.js';

/**
 * 文档间 Markdown 链接（有向边：source → target）。
 *
 * 由后端在**写入/编辑文档时自动解析**维护，不对任何 API 直接暴露写入接口：
 * - `target` 存目标文档的**绝对路径**（如 `/设定/人物卡.md`）；
 *   解析规则见 `lib/links.ts`：只入库指向 `.md` 的链接；**不要求目标文档已存在**，
 *   指向尚未创建文档的链接同样记录（悬空链接），等该路径出现文档后自动生效；
 * - 目标文档被删除时记录**保持原路径不变**（变为悬空链接），同路径文档重建后链接自动恢复。
 *
 * 同一文档内出现的重复目标会去重存储（一条 `(documentId, target)` 唯一记录）。
 * 文档删除后其**出链**（本表 `documentId` 指向该文档的行）随之删除。
 */
export class DocumentLink extends Model<InferAttributes<DocumentLink>, InferCreationAttributes<DocumentLink>> {
    @Attribute(DataTypes.INTEGER)
    @PrimaryKey
    @AutoIncrement
    declare id: CreationOptional<number>;

    /** 链接所在的源文档（出链的持有者）。 */
    @Attribute(DataTypes.INTEGER)
    @NotNull
    declare documentId: number;

    /** 目标文档绝对路径；目标文档可能尚不存在或已被删除（悬空链接）。 */
    @Attribute(DataTypes.STRING)
    @NotNull
    declare target: string;

    @BelongsTo(() => Document, {
        foreignKey: {
            name: 'documentId',
            onDelete: 'CASCADE',
        },
        targetKey: 'id',
        inverse: {
            type: 'hasMany',
            as: 'links',
        },
        foreignKeyConstraints: true,
    })
    declare document: NonAttribute<Document>;
}
