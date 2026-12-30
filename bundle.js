const fs = require("fs"),
  read = (p) => fs.readFileSync(p, "utf8"),
  base = (p) => fs.readFileSync(p).toString("base64");
let images = {};
for (let i = 0; i < 6; i++)
  images["d" + i + ".jpg"] =
    "data:image/jpeg;base64," + base("public/d" + i + ".jpg");
fs.writeFileSync(
  "../Om-Shakthi.html",
  read("public/index.html")
    .replace(
      /<link.*?<body>/s,
      () =>
        "<style>" +
        read("public/style.css").replace(
          "font.woff2",
          "data:font/woff2;base64," +
            base(
              "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
            ),
        ) +
        "</style><body>",
    )
    .replace(
      /<script.*<\/script>/s,
      () =>
        "<script>window.art=" +
        JSON.stringify(images) +
        "</script>" +
        [
          "node_modules/lucide/dist/umd/lucide.min.js",
          "public/model.js",
          "public/app.js",
        ]
          .map((p) => "<script>" + read(p) + "\n</script>")
          .join(""),
    ),
);
fs.mkdirSync("docs",{recursive:true});fs.copyFileSync("../Om-Shakthi.html","docs/index.html");
