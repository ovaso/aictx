import type { Subject } from "@aictx/core";

export function createAnonymousSubject(): Subject {
  return {
    type: "system",
    name: "anonymous",
    permissions: []
  };
}
