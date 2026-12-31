// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { GREETING } from '../config';

export const Greeting = () => (
  <div className="mx-auto mb-6 flex size-full max-w-3xl flex-col justify-center px-4">
    <h1 className="animate-in fade-in slide-in-from-bottom-2 text-center text-lg font-semibold duration-300 md:text-xl">
      {GREETING}
    </h1>
  </div>
);
