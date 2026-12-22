import { contractNotice } from "@/lib/chat-contract-notice";

export function ContractChatNotice({ content, createdAt }: { content: string; createdAt: string }) {
  const notice = contractNotice(content);
  if (!notice) return null;
  return (
    <div className="flex justify-center">
      <section aria-label={notice.title} className="w-full min-w-0 rounded-2xl border border-emerald-border border-l-4 border-l-emerald bg-emerald-tint px-4 py-4 text-left sm:max-w-[92%]">
        <h3 className="text-base font-bold text-emerald-hover">{notice.title}</h3>
        <p className="mt-2 whitespace-pre-line break-words text-sm font-semibold leading-relaxed text-foreground">{notice.text}</p>
        <p className="mt-2 text-xs text-muted-foreground">{new Date(createdAt).toLocaleString("pl-PL")}</p>
      </section>
    </div>
  );
}