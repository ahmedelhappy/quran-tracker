import Navbar from '../Navbar';
import Footer from '../Footer';

// What every signed-in page sits in: the bar, one main landmark at one width,
// the footer. Only the reader lays itself out (it is full-bleed). The room at
// the bottom on phones belongs to the tab bar (Navbar), plus the home
// indicator; `bottomBar` leaves more for a bar the page fixes there itself.
export default function PageShell({ children, width = 'max-w-6xl', bottomBar = false }) {
  return (
    <div className="min-h-dvh bg-canvas flex flex-col">
      <Navbar />
      <main
        id="main-content"
        className={`grow w-full ${width} mx-auto px-4 sm:px-6 pt-20 md:pt-24 ${bottomBar ? 'pb-28 md:pb-32' : 'pb-10'}`}
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
