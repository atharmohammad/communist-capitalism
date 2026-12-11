// Writes the plain share picture into the site: public/card-pot.png. Run after changing the card's look.
import { writeFileSync } from "node:fs"
import { plainCard } from "../functions/card.ts"

writeFileSync("public/card-pot.png", await plainCard())
console.log("public/card-pot.png written")
