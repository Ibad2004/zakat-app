// A placeholder until the Home screen (issue #4).
import Link from "next/link";
import { Card } from "@/components/Card";
import { SPEC_COPY } from "@/components/flow-copy";
import formStyles from "@/components/form.module.css";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export default function Home() {
  return (
    <>
      <h1>Zakat</h1>
      <p>Calculate your zakat, the right way</p>
      <Link href="/setup" className={formStyles.startLink}>
        {SPEC_COPY["cta.start"]}
      </Link>
      <Card>
        <ThemeSwitch />
      </Card>
    </>
  );
}
