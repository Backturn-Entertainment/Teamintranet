// Darkmode-Switch
let darkmode = localStorage.getItem("darkmode")
const themeSwitch = document.getElementById("white_dark_btn")

const enableDarkmode = () => {
    document.body.classList.add("darkmode")
    localStorage.setItem("darkmode", "active")
    themeSwitch?.setAttribute("aria-pressed", "true")
}

const disableDarkmode = () => {
    document.body.classList.remove("darkmode")
    localStorage.removeItem("darkmode")
    themeSwitch?.setAttribute("aria-pressed", "false")
}

if(darkmode === "active") enableDarkmode()

themeSwitch?.addEventListener("click", () => {
    darkmode = localStorage.getItem("darkmode")
    darkmode !== "active" ? enableDarkmode() : disableDarkmode()
})

// Cookies

    //Set Cookie
function getCookie(cname, cvalue, exdate){      // c = Cookie ; ex = expiration
    document.cookie = window.prompt = "Please enter your name (We are using Cookies): "
    
}