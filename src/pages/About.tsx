import HeroSocialMedia from "@/components/homeComponent/HeroSocialMedia";
// import { ArrowLeft } from "lucide-react";
// import { CiInstagram } from "react-icons/ci";
// import { FaFacebook } from "react-icons/fa";
import { Link } from "react-router-dom";

const About = () => {
  // const navigate = useNavigate();
  return (
    <div className="">
      {/* <Button>About Us Page</Button> */}
      {/* <div className="max-w-7xl mx-auto pt-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-gray-100 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 text-black" />
        </button>
      </div> */}
      <div className="max-w-7xl mx-auto px-4 py-8 lg:px-8">
        <div className="flex justify-center mx-auto w-6/7 md:w-2/3">
          {/* Left Column */}
          <div className="space-y-6">
            <div className="space-y-6 text-gray-600 text-justify">
              <h1 className="text-md font-semibold">
                About Architecture Simple
              </h1>
              <p className="text-sm">
                Founded in 2023, Architecture Simple is an Architecture firm
                dedicated to exploring, understanding, and creating meaningful
                buildings.
              </p>
              <p className="text-sm">
                We believe Architecture exists to serve people and that every
                place has an identity shaped by its climate, culture, history,
                materials, and industry. Good Architecture recognizes these
                conditions and responds with clarity, from the overall building
                concept to the smallest construction detail.
              </p>
              <h1 className="text-md font-semibold">Our Practice</h1>
              <p className="text-sm">
                We provide professional Architectural services across
                residential, commercial, industrial, and infrastructure
                projects. Led by a licensed architect with experience managing
                projects for organizations including Tesla, PG&E, and Southern
                California Edison, our practice combines thoughtful design with
                the technical expertise required to bring ideas into reality.
              </p>
              <p className="text-sm">
                We believe the best Architectural solutions are not necessarily
                the most complicated, but those that respond directly to the
                challenges at hand.
              </p>
              <h1 className="text-md font-semibold">Our Philosophy</h1>
              <p className="text-sm">
                Architecture should be functional, true to its place, and
                deliberate in its construction. Every decision should have a
                reason, and every element should contribute to the whole. It is
                no more complicated than that.
              </p>
              <p className="text-sm">Keep it Simple.</p>
              <h1 className="text-md font-semibold">
                Eric Rivera, AIA <br />
                <p className="italic font-light">- Founder & Principal</p>
              </h1>
            </div>
            <div className="mt-auto">
              <Link to="/contact" className="block">
                <button className="w-full py-4 px-8 text-black text-lg cursor-pointer font-light tracking-wider uppercase transition-all duration-300 ease-in-out hover:bg-black hover:text-white rounded-md border-2 border-black relative focus:outline-none focus:ring-2 focus:ring-black focus:ring-opacity-50">
                  <span className="relative z-10">Contact Us</span>
                  <span className="absolute inset-2 border border-black rounded-md pointer-events-none"></span>
                </button>
              </Link>
            </div>
          </div>
        </div>

        {/* Footer section */}
        <div>
          <HeroSocialMedia />
        </div>
      </div>
    </div>
  );
};

export default About;
