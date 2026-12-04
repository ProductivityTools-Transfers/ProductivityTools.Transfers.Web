import { getCurrentApiEnvironment } from "./Services/apiEnvironments";

export const clientScope = "openid profile ProductivityTools.Meetings.API";

export type Config = {
  readonly pathBase: string;
};

export const config: Config = {
  get pathBase(): string {
    return getCurrentApiEnvironment().apiUrl;
  },
};
