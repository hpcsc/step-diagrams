module.exports = {
  id: "config",
  width: 1000,
  height: 400,
  label: "Three phases: the build runs config.exs and prod.exs and compiles the code, the release holds sys.config and runtime.exs, and the boot runs runtime.exs with the environment before the app starts.",
  frames: [
    {x: 20, y: 30, w: 300, h: 340, label: "Build · mix release, MIX_ENV=prod", style: "group"},
    {x: 350, y: 30, w: 280, h: 340, label: "Release · the image", style: "group"},
    {x: 660, y: 30, w: 320, h: 340, label: "Boot · on every start", style: "group"},
  ],
  boxes: [
    {id: "cfg", x: 40, y: 70, w: 260, title: "config/config.exs", sub: "runs at build time"},
    {id: "prod", x: 40, y: 140, w: 260, title: "config/prod.exs", sub: "imported by config.exs"},
    {id: "code", x: 40, y: 210, w: 260, title: "compile the code", sub: "compile_env reads config now"},
    {id: "sys", x: 370, y: 70, w: 240, title: "sys.config", sub: "the build config, fixed"},
    {id: "beams", x: 370, y: 210, w: 240, title: ".beam files", sub: "the compiled code"},
    {id: "rtf", x: 370, y: 280, w: 240, title: "runtime.exs", sub: "a file, not run yet"},
    {id: "env", x: 680, y: 70, w: 280, title: "environment", sub: "DATABASE_URL=…", subId: "envs"},
    {id: "rtr", x: 680, y: 140, w: 280, title: "runtime.exs runs", sub: "reads the environment"},
    {id: "appenv", x: 680, y: 210, w: 280, title: "app env", sub: "sys.config + runtime.exs"},
    {id: "start", x: 680, y: 280, w: 280, title: "the app starts", sub: "Application.get_env/2"},
  ],
  texts: [

  ],
  lists: [

  ],
  arrows: [
    {id: "cfgSys", path: "M300 94 H370"},
    {id: "prodSys", path: "M300 164 H335 V100 H370"},
    {id: "codeBeams", path: "M300 234 H370"},
    {id: "sysApp", path: "M610 82 H645 V60 H970 V234 H960"},
    {id: "envRt", path: "M820 118 V140"},
    {id: "rtfRt", path: "M610 304 H645 V164 H680"},
    {id: "rtApp", path: "M820 188 V210"},
    {id: "appStart", path: "M820 258 V280"},
  ],
  steps: [
    {
      phase: "Build",
      text: "mix release runs with MIX_ENV=prod. config/config.exs runs, and at its end it imports config/prod.exs. Their values are fixed at this moment.",
      status: "Runs now in: the build machine",
      active: ["cfg", "prod"],
    },
    {
      phase: "Build",
      text: "The compiler builds the .beam files. Application.compile_env/3, or a module attribute that reads the config, puts the value into the compiled code.",
      status: "Runs now in: the build machine",
      active: ["codeBeams", "code", "beams"],
    },
    {
      phase: "Build",
      text: "The release writes the build config into sys.config, and copies runtime.exs as a file. runtime.exs does not run yet.",
      status: "Runs now in: the build machine",
      active: ["cfgSys", "prodSys", "sys", "rtf"],
    },
    {
      phase: "Boot",
      text: "The same image starts on each node. The container gives the environment variables, for example DATABASE_URL.",
      status: "Runs now in: each node",
      active: ["env"],
    },
    {
      phase: "Boot",
      text: "Now runtime.exs runs, at every boot. It reads the environment, for example with System.fetch_env!/1.",
      status: "Runs now in: each node",
      active: ["envRt", "rtfRt", "rtr"],
    },
    {
      phase: "Boot",
      text: "The values from runtime.exs go on top of sys.config. Together they are the app env.",
      status: "Runs now in: each node",
      active: ["sysApp", "rtApp", "appenv"],
    },
    {
      phase: "Boot",
      text: "Then the applications start. Code reads the app env at run time with Application.get_env/2 or fetch_env!/2.",
      status: "Runs now in: each node",
      active: ["appStart", "start"],
    },
    {
      phase: "A change",
      text: "To change a value that runtime.exs reads, change the environment and start the node again. No new build is needed.",
      status: "Runs now in: the deployment",
      active: ["env", "rtr"],
      texts: {envs: "POOL_SIZE=20"},
    },
    {
      phase: "A change",
      text: "To change a value in config.exs or prod.exs, you need a new build: the value is in sys.config, and maybe in the compiled code. If runtime.exs changes a value that compile_env read, the release stops the boot with an error.",
      status: "Runs now in: the build machine",
      warning: true,
      failed: ["cfg", "prod"],
    },
  ],
};
