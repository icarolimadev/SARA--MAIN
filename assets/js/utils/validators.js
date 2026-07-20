export function initvalidators() {
    const email = document.querySelector("#login-email");
    const senha = document.querySelector("#login-senha");
    const submitBtn = document.querySelector("#login-btn");
    const errorMsg = document.querySelector("#msg");
    

    submitBtn.addEventListener("click", (e) => {
        e.preventDefault();
        window.location.href = "../nutri/Dashboard.html";

        const emailValue = email.value;
        const senhaValue = senha.value;

        if (emailValue === "" || senhaValue === "") {
            errorMsg.textContent = "Por favor, preencha todos os campos.";
            errorMsg.classList.add("error");
            setTimeout(() => {
                errorMsg.textContent = "";
                errorMsg.classList.remove("error");
            }, 3000);
            return;

        }
        // Aqui você pode adicionar mais validações, como verificar o formato do e-mail ou a força da senha.
    });
}

