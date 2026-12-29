"use client";

import { ConnectionLog } from "@/components/mqtt/connection-log";
import { ConnectionPanel } from "@/components/mqtt/connection-panel";
import { MessagesPanel } from "@/components/mqtt/messages-panel";
import { PublishPanel } from "@/components/mqtt/publish-panel";
import { SubscriptionPanel } from "@/components/mqtt/subscription-panel";

export function ConsoleWorkspace() {
  return (
    <div className="grid gap-5">
      <ConnectionPanel />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:items-start">
        <div className="grid content-start gap-5">
          <SubscriptionPanel />
          <PublishPanel />
        </div>
        <MessagesPanel />
      </div>
      <ConnectionLog />
    </div>
  );
}
