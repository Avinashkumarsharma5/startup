import React from "react";
import { Helmet } from "react-helmet-async";
import { useParams } from "react-router-dom";
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY } from "../../lib/support";

const CONTENT = {
  about: { title: "About Sanskaraa", intro: "Sanskaraa is a Jharkhand-first local services marketplace for skilled workers, contractors, construction teams and Pandit Ji services.", sections: [["Our purpose", "Make trustworthy local service discovery and booking easier."], ["Our approach", "We use approved provider profiles and backend-backed booking workflows."]]},
  faq: { title: "Frequently Asked Questions", intro: "Answers to common customer questions.", sections: [["How can I book a service?", "Choose a category, enter your location and submit a booking request."], ["How are workers verified?", "A provider profile must be approved through the operations workflow before it appears in approved search results."], ["Can I request a quotation?", "Inspection-type bookings can support quotations; availability depends on the assigned workflow."], ["How do I cancel?", "Open My Bookings and use the available cancellation action before work closes."], ["How can I register?", "Use Become a Professional and submit the vendor application form."], ["How does construction booking work?", "Submit a construction enquiry or search an approved team for a matching request."], ["How do I book Pandit Ji?", "Open the Pandit Ji page, choose an approved profile and submit the ritual details."]]},
  help: { title: "Help Center", intro: "Find help with accounts, bookings and professional applications.", sections: [["Bookings", "Open My Bookings to view status, assignment and quotation updates."], ["Support", `Email ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE_DISPLAY}.`]]},
  privacy: { title: "Privacy Policy", intro: "This page describes the current platform's privacy principles. Replace with approved legal text before public commercial launch.", sections: [["Account data", "Authentication, profile and booking details are processed through Supabase."], ["Location data", "GPS coordinates are optional and must be provided through browser permission."]]},
  terms: { title: "Terms and Conditions", intro: "This page is a placeholder foundation. Use reviewed legal terms before public commercial launch.", sections: [["Bookings", "A booking request is not a guarantee of work unless an assignment and quotation workflow is completed."], ["Professional services", "Providers remain responsible for their conduct, work quality and legal compliance."]]},
  refund: { title: "Refund and Cancellation Policy", intro: "Cancellation and refund rules must follow the final operational and payment policy.", sections: [["Cancellation", "Customers can cancel eligible bookings before completion through the existing booking workflow."], ["Refunds", "Refund eligibility depends on gateway status and verified backend payment records."]]},
};

export default function InfoPage({ page: pageProp }) {
  const { page: routePage } = useParams();
  const page = pageProp || routePage || "about";
  const content = CONTENT[page] || CONTENT.about;
  return (
    <main className="min-h-screen bg-[#FFF9F2] px-4 pb-28 pt-24 sm:px-6">
      <Helmet><title>{content.title} | Sanskaraa</title><meta name="description" content={content.intro} /></Helmet>
      <div className="mx-auto max-w-4xl rounded-[2rem] border border-orange-100 bg-white p-6 shadow-sm sm:p-10">
        <h1 className="text-3xl font-bold text-[#7A1A1A]">{content.title}</h1>
        <p className="mt-4 text-sm leading-7 text-slate-600">{content.intro}</p>
        <div className="mt-8 space-y-6">
          {content.sections.map(([heading, text]) => (
            <section key={heading}><h2 className="text-lg font-bold text-slate-900">{heading}</h2><p className="mt-2 text-sm leading-7 text-slate-600">{text}</p></section>
          ))}
        </div>
      </div>
    </main>
  );
}
