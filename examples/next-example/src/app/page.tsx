import { EditableDiv } from "@raurus/core-ui/client";

const Home = () => (
  <div className="flex flex-1 flex-col items-center justify-center bg-zinc-50 font-sans">
    <EditableDiv id="hero-title" className="text-black">
      Welcome to Raurus
    </EditableDiv>
    <br />
    <br />
    <EditableDiv id="hero-subtitle" className="text-black">
      Edit this text directly on the page
    </EditableDiv>
  </div>
);

export default Home;
