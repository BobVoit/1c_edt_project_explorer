export interface MetadataItem {
	readonly name: string;
	readonly children?: readonly string[];
}

export interface EdtProject {
	readonly path: string;
	readonly name: string;
}

export type NodeKind = 'project' | 'group' | 'category' | 'object' | 'metadataCollection' | 'metadataProperty' | 'directory' | 'file';

export interface EdtTreeNode {
	readonly kind: NodeKind;
	readonly label: string;
	readonly path: string;
	readonly projectPath?: string;
	readonly isDirectory?: boolean;
	readonly metadataFile?: string;
	readonly metadataType?: string;
	readonly metadataItems?: readonly MetadataItem[];
	readonly tooltip?: string;
}

export interface MetadataCollection {
	readonly metadataType: string;
	readonly items: readonly MetadataItem[];
}

export interface MetadataInfo {
	readonly name: string;
	readonly collections: readonly MetadataCollection[];
}
