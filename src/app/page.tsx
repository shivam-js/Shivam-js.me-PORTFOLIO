import { IntroSequence } from "@/components/intro/intro-sequence";
import { Hero } from "@/components/sections/hero";
import { About } from "@/components/sections/about";
import { Projects } from "@/components/sections/projects";
import { Skills } from "@/components/sections/skills";
import { Credentials } from "@/components/sections/credentials";
import { GitHubActivity } from "@/components/sections/github-activity";
import { Contact } from "@/components/sections/contact";
import { Footer } from "@/components/layout/footer";
import { getGitHubContributions, getGitHubStats } from "@/lib/github";

export const revalidate = 180;

export default async function HomePage() {
  const [{ publicRepos }, contributions] = await Promise.all([
    getGitHubStats(),
    getGitHubContributions(),
  ]);

  return (
    <>
      <IntroSequence />
      <main>
        <Hero publicRepos={publicRepos} />
        <About />
        <Projects />
        <Skills />
        <Credentials />
        <GitHubActivity yearsData={contributions} />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
