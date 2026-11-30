export class ModuloValidacion {
    static determinarTipoCredencial(input: string): string {
        return input.includes('@') ? 'Correo' : 'RUT';
    }

    static validarFormatoCorreo(correo: string): boolean {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(correo);
    }

    static validarFormatoRut(rut: string): boolean {
        const limpio = rut.replace(/\./g, '').trim();
        const regex = /^[0-9]{7,8}-[0-9kK]{1}$/;
        return regex.test(limpio);
    }

    // Normaliza el RUT (sin puntos y con K mayúscula) para evitar errores al buscarlo en la BD
    static normalizarRut(rut: string): string {
        return rut.replace(/\./g, '').trim().toUpperCase();
    }

    // Devuelve el tipo de credencial y si su formato es válido
    static validarCredencial(credencial: string): { tipo: string; valido: boolean } {
        const tipo = this.determinarTipoCredencial(credencial);
        const valido = tipo === 'Correo'
            ? this.validarFormatoCorreo(credencial)
            : this.validarFormatoRut(credencial);
        return { tipo, valido };
    }
}