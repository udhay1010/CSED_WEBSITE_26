import StoryHeading from '../../effects/StoryHeading';

export default function Board() {
  return (
    <section id="board" data-story-section data-nav-theme="dark" aria-labelledby="board-title" className="relative z-10">
      <StoryHeading id="board-title">Who’s taking the next step?</StoryHeading>
      <div data-story-content>
        <p className="story-support">Meet the people guiding CSED’s current chapter.</p>
      </div>
    </section>
  );
}
