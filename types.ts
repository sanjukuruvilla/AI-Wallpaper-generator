export type MediaType = 'image' | 'video';

export interface GeneratedMedia {
  id: string;
  type: MediaType;
  url: string;
  prompt: string;
  timestamp: number;
}

export interface GeneratedImage extends GeneratedMedia {
  type: 'image';
  isEdit: boolean;
}

export interface GeneratedVideo extends GeneratedMedia {
  type: 'video';
  mimeType: string;
}

export interface ImagePart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

export interface TextPart {
  text: string;
}

export type ContentPart = ImagePart | TextPart;

export enum AppMode {
  GENERATE = 'GENERATE',
  EDIT = 'EDIT'
}