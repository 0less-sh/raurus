const Home = () => (
    <div className="flex flex-1 flex-col items-center justify-center bg-zinc-50 font-sans">
        <raurus-editable id="hero-title">
            <div className="text-black">Welcome to Raurus</div>
        </raurus-editable>
        <br />
        <br />
        <raurus-editable id="hero-subtitle">
            <div className="text-black">
                Edit this text directly on the page
            </div>
        </raurus-editable>
    </div>
);

export default Home;
