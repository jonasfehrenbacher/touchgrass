export const UPDATE_INFO_EVENT = "touchgrass-update-info";

type UpdateCheck = { status: "available"; version: string }
    | { status: "notChecked" | "checking" | "upToDate" | "failed" };

type Installation = { status: "downloading"; percent: number | null }
    | { status: "idle" | "preparing" | "verifying" | "launching" | "failed" };

export interface UpdateInfo {
    currentVersion: string;
    check: UpdateCheck;
    installMethod: "appImage" | "windows" | "manual";
    installation: Installation;
}
