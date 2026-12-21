// The site data with sample shorts, for the build made by `npm run build:shorts-fixture`.
export * from "../../../src/data/portfolio";

export const shortVideos = [
  { id: "sample", title: "Sample Short", description: "テスト用の仮動画です。" },
  { id: "sample-2", title: "Sample Short 2", description: "2 本目の仮動画です。" },
  { id: "sample-3", title: "Sample Short 3", description: "3 本目の仮動画です。" },
] as const;
