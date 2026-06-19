export interface CliCommand {
  name: string;
  description: string;
  status: "planned" | "available";
}

export const CLI_COMMANDS: CliCommand[] = [
  { name: "meridian create-agent", description: "Create a new Meridian agent project.", status: "planned" },
  { name: "meridian build", description: "Build the current agent project.", status: "planned" },
  { name: "meridian test", description: "Run agent tests locally.", status: "planned" },
  { name: "meridian package", description: "Package the agent for deployment.", status: "planned" },
  { name: "meridian deploy --pipeline dev", description: "Deploy using the dev pipeline.", status: "planned" },
  { name: "meridian deploy --pipeline prod", description: "Deploy using the prod pipeline.", status: "planned" },
  { name: "meridian register", description: "Register the agent with Meridian Platform.", status: "planned" }
];

export function listCliCommands(): CliCommand[] {
  return CLI_COMMANDS;
}
