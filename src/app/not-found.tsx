import Footer from "@/components/Footer";
import HttpStatusScreen from "@/components/HttpStatusScreen";
import Navbar from "@/components/Navbar";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <HttpStatusScreen status={404} />
      <Footer />
    </>
  );
}
