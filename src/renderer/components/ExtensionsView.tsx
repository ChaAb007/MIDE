import { Boxes, CheckCircle2 } from "lucide-react";

const categories = [
  {
    name: "Tools",
    items: ["Jira Connector", "Slack Connector", "Custom API Toolkit"]
  },
  {
    name: "Models",
    items: ["Enterprise GPT", "Claude Enterprise", "Local Llama Runtime"]
  },
  {
    name: "Validators",
    items: ["Schema Validator", "Governance Policy Validator"]
  },
  {
    name: "Templates",
    items: ["Jira Agent", "Knowledge Agent", "Incident Agent"]
  },
  {
    name: "Deployment Targets",
    items: ["Docker Bundle", "Python Package", "Meridian Registry"]
  }
];

export function ExtensionsView() {
  return (
    <section className="panel side-view">
      <div className="panel-titlebar">
        <span>Extensions</span>
      </div>
      <div className="side-view-body">
        <div className="extension-marketplace-note">
          <Boxes size={18} />
          <span>Installed enterprise extensions. Marketplace support is planned.</span>
        </div>
        {categories.map((category) => (
          <div className="extension-category" key={category.name}>
            <h3>{category.name}</h3>
            {category.items.map((item) => (
              <div className="extension-row" key={item}>
                <CheckCircle2 size={14} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
