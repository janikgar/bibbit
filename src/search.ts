import type { ScaledRecipeWithReport, Ingredient } from "@cooklang/cooklang";

function autoComplete(event: Event) {
  const targetElement = event.target as HTMLInputElement;
  const value = targetElement.value;
  if (value.length > 2) {
    searchByName(targetElement.value);
  }
  if (value.length == 0) {
    const ac = document.getElementById("autocomplete");
    if (ac) {
      ac.innerHTML = "";
    }
  }
}

let searchBox: HTMLInputElement | null;
try {
  searchBox = document.getElementById("searchBox") as HTMLInputElement;
  if (searchBox) {
    searchBox.addEventListener("blur", () => {
      setTimeout(() => {
        const ac = document.getElementById("autocomplete");
        if (ac) {
          ac.innerHTML = "";
        }
      }, 1000);
    });

    searchBox.addEventListener("input", autoComplete);
    searchBox.addEventListener("focus", autoComplete);
  }
} catch (e) {
  // In Node/test environment, document is not defined
  console.log(e);
  console.log("Document API not available - running in test environment");
}

export function initDB() {
  const request: IDBOpenDBRequest = window.indexedDB.open("bibbit", 1);
  let db;
  request.onerror = (event: Event) => {
    console.log("indexeddb error");
    console.log(event);
  };
  request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
    console.log(event);
    db = request.result as IDBDatabase;
    const objectStore = db.createObjectStore("recipes", { keyPath: "name" });

    objectStore.createIndex("name", "name", { unique: true });
    objectStore.createIndex("ingredients", "ingredients", {
      multiEntry: true,
      unique: false,
    });
    objectStore.createIndex("tags", "tags", {
      multiEntry: true,
      unique: false,
    });
  };
}

export function searchByName(name: string) {
  const lowerName = name.toLowerCase();

  const request: IDBOpenDBRequest = window.indexedDB.open("bibbit", 1);
  let db;
  request.onerror = (event: Event) => {
    console.log(`indexeddb error: ${event.target}`);
  };

  request.onsuccess = (event: Event) => {
    console.log(event);
    db = request.result as IDBDatabase;
    const objectStore = db
      .transaction("recipes", "readonly")
      .objectStore("recipes");

    const successes = new Set<string>();
    const storeCursor = objectStore.openCursor();
    storeCursor.onsuccess = (event: Event) => {
      console.log(event);
      const cursor = storeCursor.result as IDBCursorWithValue;
      if (cursor) {
        const curName = cursor.value.name as string;
        const lowerCurName = curName.toLowerCase();

        if (lowerCurName.includes(lowerName)) {
          successes.add(cursor.key.toString());
        } else {
          const tags = cursor.value.tags as Array<string>;
          tags.forEach((tag) => {
            if (tag.includes(lowerName)) {
              successes.add(cursor.key.toString());
            }
          });
          const ingredients = cursor.value.ingredients as Array<string>;
          ingredients.forEach((ingredient) => {
            if (ingredient.includes(lowerName)) {
              successes.add(cursor.key.toString());
            }
          });
        }
        cursor.continue();
      }
      const successArray = new Array<string>();
      successes.forEach((val) => {
        successArray.push(val);
      });

      genAutocomplete(successArray);
    };
  };
}

function genAutocomplete(results: Array<string>) {
  const acDiv = document.getElementById("autocomplete") as HTMLDivElement;
  const acList = document.createElement("div");
  acList.className = "list-group";
  for (const result of results) {
    const shortTitle = result.replace(" ", "-").toLowerCase();
    const acListItem = document.createElement("a");
    acListItem.className = "list-group-item list-group-item-action";
    acListItem.href = `#${shortTitle}`;
    acListItem.innerText = result;
    acListItem.addEventListener("click", (event: Event) => {
      event.preventDefault();
      console.log("click");
      const srcTarget = event.target as HTMLAnchorElement;
      const destTarget = srcTarget.href.split("#")[1];
      const destElement = document.getElementById(destTarget);
      if (destElement) {
        destElement.dispatchEvent(new Event("click"));
        history.pushState(null, "", `/index.html#${destTarget}`);
      }
    });
    acList.append(acListItem);
  }
  if (acDiv) {
    acDiv.innerHTML = "";
    acDiv.append(acList);
  }
}

export function addToDB(entry: ScaledRecipeWithReport) {
  const request: IDBOpenDBRequest = window.indexedDB.open("bibbit", 1);
  let db;
  request.onerror = (event: Event) => {
    console.log(`indexeddb error: ${event.target}`);
  };
  request.onsuccess = (event: Event) => {
    console.log(event);
    db = request.result as IDBDatabase;
    const transaction = db.transaction("recipes", "readwrite");

    transaction.oncomplete = () => {
      // empty; can log in the future if desired for debugging
    };
    transaction.onerror = (event: Event) => {
      const target = event.target as IDBRequest;
      console.log(target);
      console.log(`IDB transaction error: ${target.error}`);
    };

    const ingredients = new Array<string>();
    entry.recipe.ingredients.forEach((ingredient: Ingredient) => {
      ingredients.push(ingredient.name);
    });

    const objectStore = transaction.objectStore("recipes");
    objectStore.put({
      name: entry.metadata["title"],
      tags: entry.metadata.tags,
      ingredients: ingredients,
    });
  };
}
