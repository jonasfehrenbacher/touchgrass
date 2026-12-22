export const UPDATE_INFO_EVENT = "touchgrass-update-info";

type UpdateCheck = { status: "available"; version: string }
    | { status: "notChecked" | "checking" | "upToDate" | "failed" };

export interface UpdateInfo {
    currentVersion: string;
    check: UpdateCheck;
    canInstall: boolean;
}
