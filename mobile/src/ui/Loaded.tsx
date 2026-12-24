import type { ReactNode } from "react";
import { t } from "../i18n";
import { Problems } from "./controls";
import { Retry, Waiting } from "./MemberFinder";

/** What a page read from the server shows: its content, that it is on its way, or why it is not there. */
export const Loaded = ({ page, waiting, children }: { page: { data: unknown; problem: string; retry: () => void }; waiting: string; children: ReactNode }) => (
  <>
    {!!page.problem && (
      <>
        <Problems items={[t(page.problem)]} />
        <Retry onPress={page.retry} />
      </>
    )}
    {!page.data && !page.problem && <Waiting text={t(waiting)} />}
    {children}
  </>
);
