import {
  getNumericValue,
  Parser,
  ScaledRecipeWithReport,
  Step,
} from "@cooklang/cooklang";
import { addToDB } from "./search";

const baseUrl = "https://raw.githubusercontent.com/janikgar/drink-recipes/main";

export default function loadRecipes() {
  const modalToggler = document.getElementById(
    "modal-toggler",
  ) as HTMLDialogElement;

  const recipeHolder = document.getElementById("recipeHolder");

  if (recipeHolder) {
    recipeHolder.querySelectorAll("article").forEach((article) => {
      article.remove();
    });
  }

  const dropdownList = document.getElementById("recipeDropdownList");
  if (dropdownList) {
    dropdownList.querySelectorAll("li").forEach((li) => {
      li.remove();
    });
  }

  fetch(`${baseUrl}/manifest.json`)
    .then((response) => {
      if (response.headers.get("x-from-cache") !== "true") {
        modalToggler!.show();
      }
      if (response.status <= 299) {
        response
          .json()
          .then((responseText) => {
            incrementProgress(10);
            const fileNames = responseText["files"] as Array<string>;
            const sortedFileNames = fileNames.sort((a: string, b: string) => {
              if (a < b) {
                return -1;
              }
              return 1;
            });

            let progressBarUnits = 90;
            if (fileNames.length > 0) {
              progressBarUnits = 90 / fileNames.length;
            }

            for (const fileName of sortedFileNames) {
              loadRecipe(fileName, progressBarUnits);
            }
          })
          .catch((reason) => {
            console.log(`could not open JSON: ${reason}`);
          });
      }
    })
    .catch((reason) => {
      console.log(`could not load recipes: ${reason}`);
    })
    .finally(() => {
      setTimeout(() => {
        modalToggler!.close();
      }, 750);
    });
}

function incrementProgress(percent: number) {
  const progress = document.getElementById("load-progress");
  const progressBar = document.getElementById("load-progress-bar");

  const currentProgress = Number(
    progress?.hasAttribute("aria-valuenow")
      ? progress.getAttribute("aria-valuenow")
      : "0",
  );
  const newProgress = currentProgress + percent;

  progress?.setAttribute("aria-valuenow", String(newProgress));
  progressBar?.setAttribute("style", `width: ${String(newProgress)}%;`);
}

function loadRecipe(recipeName: string, incrementAmount: number) {
  fetch(`${baseUrl}/${recipeName}`).then((response) => {
    response.text().then((text) => {
      const recipeToRead = new Parser();
      const parsedText: ScaledRecipeWithReport = recipeToRead.parse(text);
      addToDB(parsedText);
      parseRecipe(parsedText);
      incrementProgress(incrementAmount);
    });
  });
}

function parseQueryString() {
  const urlParams = new URLSearchParams(location.search);
  const paramMap: { [key: string]: Array<string> } = {};
  urlParams.forEach((value, key) => {
    paramMap[key] = value.split(",");
  });
  return paramMap;
}

function innerJoin(arr1: Array<string>, arr2: Array<string>) {
  const newMap = new Map<string, Array<string>>();
  arr1.forEach((x) => {
    newMap.set(x, [""]);
  });
  arr2.forEach((y) => {
    const existing = newMap.get(y);
    if (existing !== undefined) {
      newMap.set(y, [y]);
    }
  });
  newMap.forEach((value, key) => {
    if (value[0] === "") {
      newMap.delete(key);
    }
  });
  return newMap;
}

export function isInArray(array: Array<string>, testString: string) {
  if (array === undefined || testString === undefined) {
    return false;
  }
  for (const arrayString of array) {
    if (testString === arrayString) {
      return true;
    }
  }
  return false;
}

export function estimateFraction(quantity: number): string {
  if (typeof quantity === "object") {
    const frac = quantity;
    // Handle object with num/den properties (fraction)
    if (frac["num"] !== undefined && frac["den"] !== undefined) {
      let base = "";
      if (frac["whole"] > 0) {
        base = String(frac["whole"]);
      }

      const den = frac["den"];
      const num = frac["num"];

      switch (den) {
        case 2:
          return num === 1 ? "½" : `${base}²`;
        case 3:
          return num === 1 ? "⅓" : "⅔";
        case 4:
          return num === 1 || num === 3
            ? num === 1
              ? "¼"
              : "¾"
            : `${base}${num}`;
        case 6:
          return num === 1 || num === 5
            ? num === 1
              ? "⅙"
              : "⅚"
            : `${base}${num}`;
        case 8:
          return num === 1 || num === 3 || num === 5 || num === 7
            ? num === 1
              ? "⅛"
              : num === 3
                ? "⅜"
                : num === 5
                  ? "⅝"
                  : "⅞"
            : `${base}${num}`;
      }
    }
  }

  // Handle regular numbers - check for common fractions first
  const num = Number(quantity);
  if (Number.isNaN(num)) {
    return String(quantity);
  }

  switch (num) {
    case 0.5:
      return "½";
    case 1:
      return "1";
    case 1.5:
      return "½";
    case 2:
      return "2";
    default:
      return String(quantity);
  }
}

function parseRecipe(parseResult: ScaledRecipeWithReport) {
  const queryTags = parseQueryString()["tags"];

  const recipeHolder = document.getElementById("recipeHolder");
  const recipeTemplate =
    recipeHolder?.getElementsByTagName("template")[0].content;
  const recipeClone = recipeTemplate?.cloneNode(true) as HTMLElement;
  const cardTitle = recipeClone?.querySelector(".card-title");
  const cardBody = recipeClone?.querySelector(".card-body");

  const dropdownList = document.getElementById("recipeDropdownList");

  let fullTitle: string;
  let shortTitle = "";

  if (cardTitle) {
    if (parseResult.metadata["title"]) {
      fullTitle = parseResult.metadata["title"];
      shortTitle = fullTitle.replace(/\W+/g, "-").toLowerCase();
      /*cardTitle.innerHTML = `<div role="button" id="${shortTitle}">${fullTitle}</div>`;*/
      cardTitle.innerHTML = fullTitle;
      const cardParent = cardTitle.parentElement;
      if (cardParent) {
        cardParent.addEventListener("click", (event: Event) => {
          const target = event.target as HTMLAnchorElement;
          const targetChild = target.querySelector("a");
          if (targetChild) {
            const dest = targetChild.id;
            history.pushState(null, "", `index.html#${dest}`);
          }
        });
      }

      const dropdownListEntry = document.createElement("li");
      dropdownListEntry.innerText = fullTitle;

      dropdownListEntry.addEventListener("click", (event) => {
        event.preventDefault();
        document.getElementById("closeButton")?.click();
        const srcTarget = event.target as HTMLAnchorElement;
        const destTarget = srcTarget.href.split("#")[1];
        const destElement = document.getElementById(destTarget);
        if (destElement) {
          destElement.dispatchEvent(new Event("click"));
        }
      });

      dropdownList?.append(dropdownListEntry);
    }
  }

  if (cardBody) {
    cardBody.id = `${shortTitle}-body`;
  }

  if (parseResult.metadata.tags) {
    const tagArray = parseResult.metadata.tags;

    if (queryTags) {
      if (innerJoin(queryTags, tagArray).size === 0) {
        return;
      }
    }

    const cardFooter = recipeClone?.querySelector(".card-footer");
    for (const tag of tagArray) {
      const tagBadge = document.createElement("span");
      tagBadge.className = "badge ";
      if (isInArray(queryTags, tag)) {
        tagBadge.className += "tag-primary";
      } else {
        tagBadge.className += "tag-secondary";
      }
      tagBadge.innerHTML = `<span class="tagBadge">${tag}</span>`;
      tagBadge.addEventListener("click", (event: Event) => {
        if (event.target) {
          if (isInArray(queryTags, tag) === false) {
            const target = event.target as HTMLElement;
            window.history.pushState(
              null,
              "",
              `/index.html?tags=${target.innerText}`,
            );
            tagBadge.className = "badge tag-primary";
          } else {
            window.history.pushState(null, "", "/index.html");
            tagBadge.className = "badge tag-secondary";
          }
          loadRecipes();
        }
      });
      cardFooter?.append(tagBadge);
    }
  }

  const stepList = recipeClone?.querySelector(".stepList");
  const stepArray = new Array<Node>();

  const ingredientList = recipeClone?.querySelector(".ingredientList");
  const ingredientArray = new Array<Node>();

  const equipmentList = recipeClone?.querySelector(".equipmentList");
  const equipmentArray = new Array<Node>();

  for (const item of parseResult.recipe.cookware) {
    const equipment = document.createElement("li");
    let equipmentCountIfNotOne = "";
    const itemQuantity = item.quantity?.value;
    if (getNumericValue(itemQuantity) != 1) {
      equipmentCountIfNotOne = `${itemQuantity || ""} `;
    }
    equipment.innerText = `${equipmentCountIfNotOne}${item.name}`;
    equipmentArray.push(equipment);
  }

  for (const item of parseResult.recipe.ingredients) {
    const ingredient = document.createElement("li");
    const itemQuantity = item.quantity?.value;
    if (itemQuantity) {
      const itemQuantityNum = getNumericValue(itemQuantity);
      if (itemQuantityNum) {
        const quantity = estimateFraction(itemQuantityNum);
        ingredient.innerText = `${quantity} ${item.quantity?.unit || ""} ${item.name}`;
        ingredientArray.push(ingredient);
      }
    }
  }

  /*for (let item of parseResult.recipe.timers) {
    let stepOfType = `<abbr title="${item.quantity.value.value} ${subStep.quantity.unit}">${item.name}</abbr>`
  }*/

  for (const section of parseResult.recipe.sections) {
    for (const step of section.content) {
      let stepText = "";
      const stepValue = step.value as Step;
      for (const stepPart of stepValue.items) {
        switch (stepPart.type) {
          case "text":
            stepText += stepPart.value;
            break;
          case "ingredient":
            stepText += parseResult.recipe.ingredients[stepPart.index].name;
            break;
          case "cookware":
            stepText += parseResult.recipe.cookware[stepPart.index].name;
            break;
        }
      }
      const listItem = document.createElement("li");
      listItem.innerHTML = stepText;
      stepArray.push(listItem);
    }
  }
  stepList?.append(...stepArray);
  ingredientList?.append(...ingredientArray);
  equipmentList?.append(...equipmentArray);
  recipeHolder?.appendChild(recipeClone);
}

function swRefreshMessage() {
  if ("serviceWorker" in navigator && "controller" in navigator.serviceWorker) {
    const refreshButton = document.getElementById("refreshBtn");
    refreshButton?.addEventListener("click", () => {
      navigator.serviceWorker.controller?.postMessage("refresh");
      loadRecipes();
    });
  }
}

swRefreshMessage();
