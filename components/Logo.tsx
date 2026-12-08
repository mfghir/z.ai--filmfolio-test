/* لوگوی تایپوگرافیک FilmFolio — وکتور خالص؛ رنگ‌ها از تم می‌آیند (دارک/لایت خودکار).
   حروف از Carlito-Bold به پث تبدیل شده — ساخته‌شده با scripts/filmfolio_svg_logo.py */
const INNER = `<g fill="var(--logo-clapper)"><rect x="6" y="34" width="50" height="96" rx="10"/><rect x="6" y="66" width="92" height="22" rx="9"/><g transform="rotate(-8 56 46)"><rect x="6" y="34" width="100" height="24" rx="9"/><rect x="28.5" y="36" width="7" height="20" rx="3" fill="var(--logo-hole)" transform="rotate(28 32 46)"/><rect x="52.5" y="36" width="7" height="20" rx="3" fill="var(--logo-hole)" transform="rotate(28 56 46)"/><rect x="76.5" y="36" width="7" height="20" rx="3" fill="var(--logo-hole)" transform="rotate(28 80 46)"/></g><rect x="25.5" y="46" width="11" height="11" rx="3.5" fill="var(--logo-hole)"/><rect x="25.5" y="67" width="11" height="11" rx="3.5" fill="var(--logo-hole)"/><rect x="25.5" y="88" width="11" height="11" rx="3.5" fill="var(--logo-hole)"/><rect x="25.5" y="109" width="11" height="11" rx="3.5" fill="var(--logo-hole)"/></g><g style="fill:var(--logo-film)"><path transform="translate(114.0 130.0) scale(0.07229 -0.07229)" d="M90 0ZM379 993V0H125V993ZM410 1278Q410 1245 397.0 1216.5Q384 1188 362.0 1166.5Q340 1145 310.0 1132.5Q280 1120 247 1120Q215 1120 186.5 1132.5Q158 1145 136.5 1166.5Q115 1188 102.5 1216.5Q90 1245 90 1278Q90 1311 102.5 1340.0Q115 1369 136.5 1390.5Q158 1412 186.5 1424.5Q215 1437 247 1437Q280 1437 310.0 1424.5Q340 1412 362.0 1390.5Q384 1369 397.0 1340.0Q410 1311 410 1278Z"/><path transform="translate(152.4 130.0) scale(0.07229 -0.07229)" d="M379 1437V0H125V1437Z"/><path transform="translate(190.7 130.0) scale(0.07229 -0.07229)" d="M128 0V993H284Q308 993 324.5 982.0Q341 971 346 948L363 878Q390 906 418.5 930.0Q447 954 480.0 971.5Q513 989 550.5 999.0Q588 1009 633 1009Q728 1009 789.5 958.5Q851 908 881 825Q905 874 940.5 909.0Q976 944 1019.0 966.0Q1062 988 1109.5 998.5Q1157 1009 1205 1009Q1289 1009 1354.5 983.5Q1420 958 1464.5 909.5Q1509 861 1532.0 791.0Q1555 721 1555 632V0H1301V632Q1301 811 1141 811Q1105 811 1074.0 799.5Q1043 788 1019.5 765.5Q996 743 982.5 709.5Q969 676 969 632V0H715V632Q715 728 675.0 769.5Q635 811 559 811Q508 811 464.0 788.0Q420 765 382 723V0Z"/></g><g style="fill:var(--logo-accent)"><path transform="translate(313.2 130.0) scale(0.07229 -0.07229)" d="M890 1328V1119H373V743H806V534H373V0H109V1328Z"/><circle cx="419.0" cy="94.1" r="35.9"/><path transform="translate(462.9 130.0) scale(0.07229 -0.07229)" d="M379 1437V0H125V1437Z"/><path transform="translate(501.3 130.0) scale(0.07229 -0.07229)" d="M90 0ZM379 993V0H125V993ZM410 1278Q410 1245 397.0 1216.5Q384 1188 362.0 1166.5Q340 1145 310.0 1132.5Q280 1120 247 1120Q215 1120 186.5 1132.5Q158 1145 136.5 1166.5Q115 1188 102.5 1216.5Q90 1245 90 1278Q90 1311 102.5 1340.0Q115 1369 136.5 1390.5Q158 1412 186.5 1424.5Q215 1437 247 1437Q280 1437 310.0 1424.5Q340 1412 362.0 1390.5Q384 1369 397.0 1340.0Q410 1311 410 1278Z"/><path transform="translate(539.6 130.0) scale(0.07229 -0.07229)" d="M552 1009Q661 1009 751.0 973.5Q841 938 905.0 871.5Q969 805 1004.0 710.5Q1039 616 1039 499Q1039 380 1004.0 285.0Q969 190 905.0 123.5Q841 57 751.0 21.0Q661 -15 552 -15Q442 -15 351.5 21.0Q261 57 196.5 123.5Q132 190 97.0 285.0Q62 380 62 499Q62 616 97.0 710.5Q132 805 196.5 871.5Q261 938 351.5 973.5Q442 1009 552 1009ZM552 179Q667 179 722.0 259.5Q777 340 777 497Q777 654 722.0 734.5Q667 815 552 815Q435 815 379.5 734.5Q324 654 324 497Q324 340 379.5 259.5Q435 179 552 179Z"/></g><g style="fill:var(--logo-hole)"><polygon points="403.2,71.9 403.2,116.4 438.7,94.1"/></g>`;

export default function Logo({
  height = 28,
  className = "",
}: {
  height?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 623 150"
      height={height}
      width={Math.round((height * 623) / 150)}
      className={className}
      role="img"
      aria-label="FilmFolio"
      dangerouslySetInnerHTML={{ __html: INNER }}
    />
  );
}
