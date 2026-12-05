// Shared by server and client code (a "use client" file can't export plain values to the server).
export type CrewName = "rook" | "bolt" | "sprout" | "quill" | "spark" | "nova" | "wing";
export type Pose = "idle" | "wave" | "think" | "cheer" | "point" | "oops" | "sleep" | "celebrate-big";
export const POSES: Pose[] = ["idle", "wave", "think", "cheer", "point", "oops", "sleep"];
