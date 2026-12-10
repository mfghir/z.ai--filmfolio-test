"use client";

import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { faNum } from "@/lib/constants";
import {
  loadFeedback,
  movieVotes,
  setFeedback,
  type AppUser,
} from "@/lib/storage";
import type { Item } from "@/lib/types";

/* مودال پرسش‌وپاسخ بازخورد (Dialog شادcn) — بیننده روی فیلمِ کاربر دیگر لایک/دیس‌لایک می‌زند
   و (اختیاری) نظرش را می‌نویسد؛ کامنت‌های قبلی بقیه هم همین‌جا دیده می‌شود */
export default function FeedbackModal({
  item,
  ownerUid,
  viewer,
  onClose,
}: {
  item: Item;
  ownerUid: string;
  viewer: AppUser;
  onClose: () => void;
}) {
  const [vote, setVote] = useState<1 | -1 | 0>(() => movieVotes(ownerUid, item.id, viewer.id).my);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(onClose, 900);
    return () => clearTimeout(t);
  }, [saved, onClose]);

  const stats = movieVotes(ownerUid, item.id, viewer.id);
  /* فقط کامنت‌های منتشرشدهٔ بقیه نمایش داده می‌شود — کامنت‌های در انتظار تأیید هنوز زیر فیلم نمی‌آید */
  const others = loadFeedback().filter(
    (f) =>
      f.movieUid === ownerUid &&
      f.movieId === item.id &&
      f.voter !== viewer.id &&
      f.comment &&
      f.approved
  );

  const submit = () => {
    setFeedback(ownerUid, item.id, viewer.id, viewer.name, vote === 0 ? null : vote, text.trim() || null);
    setSaved(true);
    setTick((t) => t + 1);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(94vw,520px)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="text-[16.5px]">نظرت دربارهٔ «{item.t}»؟</DialogTitle>
            <p className="mt-1 text-[12.5px] leading-6 text-mute">
              رأی بده و اگر دوست داشتی، پاسخت را بنویس — کامنتت بعد از تأیید صاحب لیست زیر فیلم منتشر می‌شود.
            </p>
          </div>
          <DialogCloseX onClose={onClose} />
        </div>

        {/* رأی */}
        <div className="mt-4 flex gap-2.5">
          <Button
            variant={vote === 1 ? "secondary" : "outline"}
            onClick={() => setVote(vote === 1 ? 0 : 1)}
            aria-pressed={vote === 1}
            className={`flex-1 py-3.5 ${vote === 1 ? "border-[#34d399] bg-[#34d3991f] font-bold text-[#34d399]" : ""}`}
          >
            👍 لایک <b className="text-[12px]">{faNum(stats.likes)}</b>
          </Button>
          <Button
            variant={vote === -1 ? "secondary" : "outline"}
            onClick={() => setVote(vote === -1 ? 0 : -1)}
            aria-pressed={vote === -1}
            className={`flex-1 py-3.5 ${vote === -1 ? "border-[#f87171] bg-[#f871711f] font-bold text-[#f8a1a1]" : ""}`}
          >
            👎 دیس‌لایک <b className="text-[12px]">{faNum(stats.dislikes)}</b>
          </Button>
        </div>

        {/* پرسش و پاسخ */}
        <label className="mt-4 block text-[12.5px] text-mute">
          چرا این رأی را دادی؟ <small>(پرسش ما از تو — پاسخ اختیاری است)</small>
          <Textarea
            dir="auto"
            rows={3}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="مثلاً: پایان‌بندی‌شش عالی بود، ولی قسمت‌های وسط کش‌دار بود"
            className="mt-1.5"
          />
        </label>

        {saved ? (
          <div className="mt-4 rounded-xl border border-[#34d39955] bg-[#34d39914] px-4 py-3 text-center text-[13px] font-bold text-[#34d399]">
            ثبت شد ✔ ممنون از بازخوردت
            {ownerUid !== viewer.id && text.trim() && (
              <p className="mt-1 text-[11.5px] font-medium text-mute">
                کامنتت بعد از تأیید صاحب لیست زیر فیلم نمایش داده می‌شود.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4 flex justify-end gap-2.5">
            <Button variant="outline" onClick={onClose}>
              انصراف
            </Button>
            <Button onClick={submit} disabled={vote === 0 && !text.trim()}>
              ثبت بازخورد
            </Button>
          </div>
        )}

        {/* کامنت‌های قبلی بینندگان دیگر */}
        {others.length > 0 && (
          <div className="mt-5 border-t border-line pt-4" key={tick}>
            <div className="mb-2.5 text-[12.5px] font-bold text-mute">بازخورد بقیه ({faNum(others.length)})</div>
            <div className="flex flex-col gap-2.5">
              {others.slice(0, 6).map((f) => (
                <div key={f.voter} className="flex items-start gap-2.5 rounded-xl border border-line bg-card px-3 py-2.5">
                  <Avatar uid={f.voter} name={f.voterName} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[12px]">
                      <b className="truncate text-ink" dir="auto">{f.voterName}</b>
                      <span className="text-[11px]">{f.vote === 1 ? "👍" : f.vote === -1 ? "👎" : "💬"}</span>
                    </div>
                    {f.comment && (
                      <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-6 text-mute" dir="auto">
                        {f.comment}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
