// Hidrantes para computador: sirve la aplicación solo a este equipo, guarda los
// datos en un archivo y la muestra en una ventana de Edge o Chrome.
package main

import (
	"embed"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed all:web
var web embed.FS

const (
	host   = "127.0.0.1:47321"
	origen = "http://" + host
	marca  = "hidrantes-ok"
)

var (
	mu       sync.Mutex
	ultimo   atomic.Int64 // último aviso de la ventana
	ventanas atomic.Int32 // procesos de ventana vivos
)

func carpeta() (string, error) {
	d := os.Getenv("HIDRANTES_DATOS")
	if d == "" {
		b, err := os.UserConfigDir()
		if err != nil {
			return "", err
		}
		d = filepath.Join(b, "Hidrantes")
	}
	return d, os.MkdirAll(d, 0o700)
}

// guardar escribe completo en un archivo aparte y luego lo cambia por el actual,
// así un corte de energía no deja datos a medias.
func guardar(ruta string, b []byte) error {
	tmp := ruta + ".tmp"
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if err == nil {
		err = f.Sync()
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	if old, e := os.ReadFile(ruta); e == nil {
		if e = os.WriteFile(ruta+".bak", old, 0o600); e != nil {
			return e
		}
	}
	return os.Rename(tmp, ruta)
}

func manejador(dir string) http.Handler {
	ruta := filepath.Join(dir, "datos.json")
	sub, _ := fs.Sub(web, "web")
	est := http.FileServer(http.FS(sub))
	m := http.NewServeMux()
	m.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) {
		ultimo.Store(time.Now().Unix())
		io.WriteString(w, marca)
	})
	m.HandleFunc("/api/abrir", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "", http.StatusMethodNotAllowed)
			return
		}
		abrir(dir)
		io.WriteString(w, marca)
	})
	m.HandleFunc("/api/data", func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		switch r.Method {
		case http.MethodGet:
			b, err := os.ReadFile(ruta)
			if err != nil && !errors.Is(err, os.ErrNotExist) {
				http.Error(w, "lectura", http.StatusInternalServerError)
				return
			}
			w.Header().Set("Content-Type", "application/json")
			w.Write(b)
		case http.MethodPut:
			b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 64<<20))
			if err != nil || !json.Valid(b) {
				http.Error(w, "datos", http.StatusBadRequest)
				return
			}
			if err := guardar(ruta, b); err != nil {
				http.Error(w, "escritura", http.StatusInternalServerError)
				return
			}
			w.WriteHeader(http.StatusNoContent)
		default:
			http.Error(w, "", http.StatusMethodNotAllowed)
		}
	})
	m.Handle("/", est)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Ninguna otra página abierta en el navegador puede leer ni cambiar los datos.
		o := r.Header.Get("Origin")
		if r.Host != host || (o != "" && o != origen) {
			http.Error(w, "", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("X-Frame-Options", "DENY")
		m.ServeHTTP(w, r)
	})
}

func navegador() string {
	var c []string
	for _, v := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
		if b := os.Getenv(v); b != "" {
			c = append(c, filepath.Join(b, "Microsoft", "Edge", "Application", "msedge.exe"), filepath.Join(b, "Google", "Chrome", "Application", "chrome.exe"))
		}
	}
	for _, p := range c {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	return ""
}

func abrir(dir string) {
	ultimo.Store(time.Now().Unix())
	if runtime.GOOS != "windows" {
		return
	}
	if n := navegador(); n != "" {
		cmd := exec.Command(n, "--app="+origen+"/", "--user-data-dir="+filepath.Join(dir, "ventana"), "--no-first-run", "--no-default-browser-check", "--window-size=1280,820")
		if cmd.Start() == nil {
			ventanas.Add(1)
			go func() { cmd.Wait(); ventanas.Add(-1) }()
			return
		}
	}
	exec.Command("rundll32", "url.dll,FileProtocolHandler", origen+"/").Start()
}

func yaAbierto() bool {
	c := &http.Client{Timeout: 3 * time.Second}
	r, err := c.Post(origen+"/api/abrir", "text/plain", nil)
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64))
	return string(b) == marca
}

func main() {
	dir, err := carpeta()
	if err != nil {
		log.Fatal(err)
	}
	l, err := net.Listen("tcp", host)
	if err != nil {
		if !yaAbierto() {
			avisar("No se pudo abrir Hidrantes porque otro programa usa su puerto (47321). Reinicie el computador e intente de nuevo.")
		}
		return
	}
	go func() { log.Fatal((&http.Server{Handler: manejador(dir), ReadHeaderTimeout: 10 * time.Second}).Serve(l)) }()
	abrir(dir)
	for {
		time.Sleep(15 * time.Second)
		if ventanas.Load() == 0 && time.Now().Unix()-ultimo.Load() > 180 {
			return
		}
	}
}
