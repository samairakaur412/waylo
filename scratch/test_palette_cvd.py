def hex_to_rgb(h):
    return [int(h.lstrip('#')[i:i+2], 16) for i in (0, 2, 4)]

def rgb_to_hex(r, g, b):
    return f"#{int(round(r)):02X}{int(round(g)):02X}{int(round(b)):02X}"

M_protan = [
    [0.56667, 0.43333, 0.00000],
    [0.55833, 0.44167, 0.00000],
    [0.00000, 0.24167, 0.75833]
]

M_deutan = [
    [0.62500, 0.37500, 0.00000],
    [0.70000, 0.30000, 0.00000],
    [0.00000, 0.30000, 0.70000]
]

colors = {
    'Primary Lavender': '#9373C8',
    'Completed Teal': '#087F8C',
    'Next Step Amber': '#B96A08',
    'Pending Slate': '#66758A',
    'Deep Navy': '#24344D',
    'Warm Ivory': '#F8F6F2'
}

def sim(c_hex, mat):
    r, g, b = hex_to_rgb(c_hex)
    nr = mat[0][0]*r + mat[0][1]*g + mat[0][2]*b
    ng = mat[1][0]*r + mat[1][1]*g + mat[1][2]*b
    nb = mat[2][0]*r + mat[2][1]*g + mat[2][2]*b
    return rgb_to_hex(min(255, max(0, nr)), min(255, max(0, ng)), min(255, max(0, nb)))

print(f"{'Name':<20} | {'Original':<9} | {'Deuteranopia':<12} | {'Protanopia':<10}")
print('-'*60)
for name, hex_val in colors.items():
    deu = sim(hex_val, M_deutan)
    pro = sim(hex_val, M_protan)
    print(f"{name:<20} | {hex_val:<9} | {deu:<12} | {pro:<10}")
