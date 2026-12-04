from fastapi import FastAPI

app = FastAPI(title="Petere API")


@app.get("/")
def raiz():
    return {"mensagem": "Olá! A API do Petere está funcionando."}