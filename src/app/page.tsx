// A placeholder until the Home screen (issue #4).
import { Card } from "@/components/Card";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export default function Home() {
  return (
    <>
      <h1>Zakat</h1>
      <p>Calculate your zakat, the right way</p>
      <Card>
        <ThemeSwitch />
      </Card>
    </>
  );
}
