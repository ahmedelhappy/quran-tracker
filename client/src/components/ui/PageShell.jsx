import Navbar from '../navbar/Navbar';
import Footer from '../Footer';

// What every signed-in page sits in: the bar, one main landmark at one width,
// the footer. Only the reader lays itself out (it is full-bleed).
export default function PageShell({ children, width = 'max-w-6xl' }) {
  return (
    <div className="min-h-dvh bg-canvas flex flex-col">
      <Navbar />
      <main
        id="main-content"
        className={`grow w-full ${width} mx-auto px-4 sm:px-6 pt-20 md:pt-24 pb-10`}
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
